import crypto from "node:crypto";
import {
    IAddWorkspaceMemberPayload,
  ICreateWorkspacePayload,
  IUpdateWorkspaceMemberRolePayload,
  IUpdateWorkspacePayload,
} from "./workspace.interface";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";
import httpStatus from "http-status";
import { WorkspaceRole } from "../../../generated/prisma/enums";

const generateSlug = (text: string): string => {
  const base = text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `ws-${crypto.randomBytes(3).toString("hex")}`;
};

// ১. অর্গানাইজেশনের ভেতর নতুন Workspace তৈরি (ক্রিয়েটর অটো ADMIN হবে)
const createWorkspace = async (
  orgId: string,
  userId: string,
  payload: ICreateWorkspacePayload,
) => {
  let slug = payload.slug
    ? payload.slug.trim().toLowerCase()
    : generateSlug(payload.name);

  const existingSlug = await prisma.workspace.findUnique({
    where: {
      organizationId_slug: {
        organizationId: orgId,
        slug,
      },
    },
  });

  if (existingSlug) {
    if (payload.slug) {
      throw new AppError(
        httpStatus.CONFLICT,
        "A workspace with this slug already exists in this organization.",
      );
    }
    slug = `${slug}-${crypto.randomBytes(2).toString("hex")}`;
  }

  const workspace = await prisma.$transaction(async (tx) => {
    const ws = await tx.workspace.create({
      data: {
        organizationId: orgId,
        name: payload.name.trim(),
        slug,
        description: payload.description?.trim(),
      },
    });

    await tx.workspaceMember.create({
      data: {
        workspaceId: ws.id,
        userId,
        role: WorkspaceRole.ADMIN,
      },
    });

    return ws;
  });

  return workspace;
};

// ২. অর্গানাইজেশনের ভেতর ইউজার যেসব Workspace-এর মেম্বার শুধু সেগুলো দেখা (Data Isolation)
const getMyWorkspacesInOrg = async (orgId: string, userId: string) => {
  const memberships = await prisma.workspaceMember.findMany({
    where: {
      userId,
      workspace: {
        organizationId: orgId,
      },
    },
    include: {
      workspace: {
        include: {
          _count: {
            select: {
              members: true,
            },
          },
        },
      },
    },
    orderBy: { joinedAt: "desc" },
  });

  return memberships.map((m) => ({
    ...m.workspace,
    myRole: m.role,
    joinedAt: m.joinedAt,
  }));
};

// ৩. নির্দিষ্ট Workspace ডিটেইলস
const getWorkspaceById = async (workspaceId: string, userId: string) => {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: {
      organization: {
        select: { id: true, name: true, slug: true },
      },
      _count: {
        select: {
          members: true,
        },
      },
      members: {
        where: { userId },
        select: { role: true },
      },
    },
  });

  if (!workspace) {
    throw new AppError(httpStatus.NOT_FOUND, "Workspace not found.");
  }

  return {
    id: workspace.id,
    organizationId: workspace.organizationId,
    organization: workspace.organization,
    name: workspace.name,
    slug: workspace.slug,
    description: workspace.description,
    createdAt: workspace.createdAt,
    updatedAt: workspace.updatedAt,
    _count: workspace._count,
    myRole: workspace.members[0]?.role ?? null,
  };
};

// ৪. Workspace আপডেট করা (শুধু Workspace ADMIN)
const updateWorkspace = async (
  workspaceId: string,
  payload: IUpdateWorkspacePayload,
) => {
  const updated = await prisma.workspace.update({
    where: { id: workspaceId },
    data: {
      ...(payload.name !== undefined && { name: payload.name.trim() }),
      ...(payload.description !== undefined && {
        description: payload.description ? payload.description.trim() : null,
      }),
    },
  });

  return updated;
};

// ৫. Workspace ডিলিট করা (শুধু Workspace ADMIN)
const deleteWorkspace = async (workspaceId: string) => {
  await prisma.workspace.delete({
    where: { id: workspaceId },
  });

  return { message: "Workspace deleted successfully." };
};

// ৬. Workspace মেম্বার লিস্ট
const getWorkspaceMembers = async (workspaceId: string) => {
  const members = await prisma.workspaceMember.findMany({
    where: { workspaceId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          avatar: true,
        },
      },
    },
    orderBy: { joinedAt: "asc" },
  });

  return members;
};



// ৭. Organization মেম্বারকে Workspace-এ যুক্ত করা
const addWorkspaceMember = async (
	workspaceId: string,
	organizationId: string,
	payload: IAddWorkspaceMemberPayload,
) => {
	// যাকে অ্যাড করা হচ্ছে সে আগে এই Organization-এর মেম্বার কি না চেক করা
	const isOrgMember = await prisma.organizationMember.findUnique({
		where: {
			organizationId_userId: {
				organizationId,
				userId: payload.userId,
			},
		},
	});

	if (!isOrgMember) {
		throw new AppError(
			httpStatus.BAD_REQUEST,
			"User must be a member of the organization before joining a workspace.",
		);
	}

	const existingWsMember = await prisma.workspaceMember.findUnique({
		where: {
			workspaceId_userId: {
				workspaceId,
				userId: payload.userId,
			},
		},
	});

	if (existingWsMember) {
		throw new AppError(
			httpStatus.CONFLICT,
			"User is already a member of this workspace.",
		);
	}

	const member = await prisma.workspaceMember.create({
		data: {
			workspaceId,
			userId: payload.userId,
			role: payload.role ?? WorkspaceRole.MEMBER,
		},
		include: {
			user: {
				select: { id: true, name: true, email: true, avatar: true },
			},
		},
	});

	return member;
};


// ৮. Workspace মেম্বারের রোল আপডেট করা (শেষ ADMIN ডিমোট করা যাবে না)
const updateWorkspaceMemberRole = async (
	workspaceId: string,
	targetUserId: string,
	payload: IUpdateWorkspaceMemberRolePayload,
) => {
	const member = await prisma.workspaceMember.findUnique({
		where: {
			workspaceId_userId: {
				workspaceId,
				userId: targetUserId,
			},
		},
	});

	if (!member) {
		throw new AppError(
			httpStatus.NOT_FOUND,
			"Member not found in this workspace.",
		);
	}

	if (
		member.role === WorkspaceRole.ADMIN &&
		payload.role !== WorkspaceRole.ADMIN
	) {
		const adminCount = await prisma.workspaceMember.count({
			where: { workspaceId, role: WorkspaceRole.ADMIN },
		});
		if (adminCount <= 1) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Workspace must have at least one admin.",
			);
		}
	}

	const updated = await prisma.workspaceMember.update({
		where: { id: member.id },
		data: { role: payload.role },
		include: {
			user: {
				select: { id: true, name: true, email: true, avatar: true },
			},
		},
	});

	return updated;
};



// ৯. Workspace থেকে মেম্বার রিমুভ করা (শেষ ADMIN ও নিজেকে রিমুভ করা যাবে না)
const removeWorkspaceMember = async (
	workspaceId: string,
	targetUserId: string,
	actorUserId: string,
) => {
	if (targetUserId === actorUserId) {
		throw new AppError(
			httpStatus.BAD_REQUEST,
			"You cannot remove yourself from the workspace.",
		);
	}

	const member = await prisma.workspaceMember.findUnique({
		where: {
			workspaceId_userId: {
				workspaceId,
				userId: targetUserId,
			},
		},
	});

	if (!member) {
		throw new AppError(
			httpStatus.NOT_FOUND,
			"Member not found in this workspace.",
		);
	}

	if (member.role === WorkspaceRole.ADMIN) {
		const adminCount = await prisma.workspaceMember.count({
			where: { workspaceId, role: WorkspaceRole.ADMIN },
		});
		if (adminCount <= 1) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Cannot remove the last admin of the workspace.",
			);
		}
	}

	await prisma.workspaceMember.delete({
		where: { id: member.id },
	});

	return { message: "Member removed from workspace successfully." };
};



export const workspaceService = {
	createWorkspace,
	getMyWorkspacesInOrg,
	getWorkspaceById,
	updateWorkspace,
	deleteWorkspace,
	getWorkspaceMembers,
	addWorkspaceMember,
	updateWorkspaceMemberRole,
	removeWorkspaceMember,
};