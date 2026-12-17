import crypto from "crypto";
import {
  ICreateOrganizationPayload,
  IUpdateOrganizationPayload,
  IUpdateOrgMemberRolePayload,
} from "./organization.interface";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";
import httpStatus from "http-status";
import { OrgRole } from "../../../generated/prisma/enums";

// নাম থেকে URL-friendly slug বানানোর হেল্পার
const generateSlug = (text: string): string => {
  const base = text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `org-${crypto.randomBytes(3).toString("hex")}`;
};

// ১. নতুন Organization তৈরি (ক্রিয়েটর অটো ORG_OWNER হবে)

const createOrganization = async (
  userId: string,
  payload: ICreateOrganizationPayload,
) => {
  let slug = payload.slug
    ? payload.slug.trim().toLowerCase()
    : generateSlug(payload.name);

  const existingSlug = await prisma.organization.findUnique({
    where: {
      slug,
    },
  });

  if (existingSlug) {
    if (payload.slug) {
      throw new AppError(
        httpStatus.CONFLICT,
        "An organization with this slug already exists.",
      );
    }

    slug = `${slug}-${crypto.randomBytes(2).toString("hex")}`;
  }

  const organization = await prisma.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: {
        name: payload.name.trim(),
        slug,
        logoUrl: payload.logoUrl,
      },
    });

    await tx.organizationMember.create({
      data: {
        organizationId: org.id,
        userId,
        role: OrgRole.ORG_OWNER,
      },
    });

    return org;
  });

  return organization;
};

// ২. লগইন করা ইউজারের সব Organization দেখা (Tenant Scoped)

const getMyOrganizations = async (userId: string) => {
  const memberships = await prisma.organizationMember.findMany({
    where: {
      userId,
    },
    include: {
      organization: {
        include: {
          _count: {
            select: {
              members: true,
              workspaces: true,
            },
          },
        },
      },
    },
    orderBy: {
      joinedAt: "desc",
    },
  });

  return memberships.map((m) => ({
    ...m.organization,
    myRole: m.role,
    joinedAt: m.joinedAt,
  }));
};

// ৩. নির্দিষ্ট Organization-এর ডিটেইলস দেখা
const getOrganizationById = async (orgId: string, userId: string) => {
  const organization = await prisma.organization.findUnique({
    where: {
      id: orgId,
    },
    include: {
      _count: {
        select: {
          members: true,
          workspaces: true,
        },
      },
      members: {
        where: {
          userId,
        },
        select: {
          role: true,
        },
      },
    },
  });

  if (!organization) {
    throw new AppError(httpStatus.NOT_FOUND, "Organization not found.");
  }

  return {
    id: organization.id,
    name: organization.name,
    slug: organization.slug,
    logoUrl: organization.logoUrl,
    createdAt: organization.createdAt,
    updatedAt: organization.updatedAt,
    _count: organization._count,
    myRole: organization.members[0]?.role ?? null,
  };
};

// ৪. Organization আপডেট করা (ORG_OWNER বা ORG_ADMIN)

const updateOrganization = async (
  orgId: string,
  payload: IUpdateOrganizationPayload,
) => {
  const updated = await prisma.organization.update({
    where: {
      id: orgId,
    },
    data: {
      ...(payload.name !== undefined && {
        name: payload.name.trim(),
      }),
      ...(payload.logoUrl !== undefined && {
        logoUrl: payload.logoUrl,
      }),
    },
  });
  return updated;
};

// ৫. Organization ডিলিট করা (শুধু ORG_OWNER)
const deleteOrganization = async (orgId: string) => {
  await prisma.organization.delete({
    where: { id: orgId },
  });

  return { message: "Organization deleted successfully." };
};

// ৬. Organization-এর সব মেম্বার লিস্ট দেখা

const getOrganizationMembers = async (orgId: string) => {
  const member = await prisma.organizationMember.findMany({
    where: { organizationId: orgId },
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

    orderBy: {
      joinedAt: "asc",
    },
  });
  return member;
};

// ৭. মেম্বারের রোল আপডেট করা (শেষ ORG_OWNER ডিমোট করা যাবে না)

const updateMemberRole = async (
  orgId: string,
  targetUserId: string,
  payload: IUpdateOrgMemberRolePayload,
) => {
  const member = await prisma.organizationMember.findUnique({
    where: {
      organizationId_userId: {
        organizationId: orgId,
        userId: targetUserId,
      },
    },
  });

  if (!member) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Member not found in this organization.",
    );
  }

  if (member.role === OrgRole.ORG_OWNER && payload.role !== OrgRole.ORG_OWNER) {
    const ownerCount = await prisma.organizationMember.count({
      where: {
        organizationId: orgId,
        role: OrgRole.ORG_OWNER,
      },
    });

    if (ownerCount <= 1) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Organization must have at least one owner.",
      );
    }
  }

  const updated = await prisma.organizationMember.update({
    where: {
      id: member.id,
    },
    data: {
      role: payload.role,
    },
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
  });

  return updated;
};

// ৮. Organization থেকে মেম্বার রিমুভ করা (শেষ ORG_OWNER রিমুভ করা যাবে না)

const removeMember = async (
  orgId: string,
  targetUserId: string,
  actorUserId: string,
) => {
  if (targetUserId === actorUserId) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "You cannot remove yourself from the organization.",
    );
  }

  const member = await prisma.organizationMember.findUnique({
    where: {
      organizationId_userId: {
        organizationId: orgId,
        userId: targetUserId,
      },
    },
  });

  if (!member) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Member not found in this organization.",
    );
  }

  if (member.role === OrgRole.ORG_OWNER) {
    const ownerCount = await prisma.organizationMember.count({
      where: {
        organizationId: orgId,
        role: OrgRole.ORG_OWNER,
      },
    });

    if (ownerCount <= 1) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Cannot remove the last owner of the organization.",
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    // অর্গানাইজেশন থেকে সরালে তার অধীনস্থ সব Workspace মেম্বারশিপও সরানো উচিত

    await tx.workspaceMember.deleteMany({
      where: {
        userId: targetUserId,
        workspace: {
          organizationId: orgId,
        },
      },
    });

    await tx.organizationMember.delete({
      where: {
        id: member.id,
      },
    });
  });

  return { message: "Member removed from organization successfully." };
};

export const organizationService = {
  createOrganization,
	getMyOrganizations,
	getOrganizationById,
	updateOrganization,
	deleteOrganization,
	getOrganizationMembers,
	updateMemberRole,
	removeMember,
};
