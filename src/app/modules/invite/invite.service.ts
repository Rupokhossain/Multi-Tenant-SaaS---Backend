import { OrgRole, WorkspaceRole } from "../../../generated/prisma/enums";
import { ICreateInvitePayload } from "./invite.interface";
import crypto from "node:crypto";
import httpStatus from "http-status";
import { AppError } from "../../utils/AppError";
import { prisma } from "../../lib/prisma";
import config from "../../config";
import { transporter } from "../../lib/nodemailer";
import path from "node:path";
import ejs from "ejs";

const INVITE_EXPIRY_DAYS = 7;

// ১. টিম মেম্বারকে ইনভাইট পাঠানো (ORG_OWNER বা ORG_ADMIN)
const createInvite = async (
  orgId: string,
  actorRole: OrgRole,
  payload: ICreateInvitePayload,
) => {
  const email = payload.email.trim().toLowerCase();
  const orgRole = payload.orgRole ?? OrgRole.ORG_MEMBER;

  	// শুধুমাত্র ORG_OWNER কাউকে ORG_OWNER হিসেবে ইনভাইট করতে পারবে
    	if (orgRole === OrgRole.ORG_OWNER && actorRole !== OrgRole.ORG_OWNER) {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"Only an organization owner can invite another owner.",
		);
	}

    const organization = await prisma.organization.findUnique({
        where: {
            id: orgId
        },
        select: {
            id: true,
            name: true
        }
    })

    if (!organization) {
		throw new AppError(httpStatus.NOT_FOUND, "Organization not found.");
	}


    // ইউজার আগে থেকেই অর্গানাইজেশনের মেম্বার কি না চেক করা
	const existingUser = await prisma.user.findUnique({
		where: { email },
		select: { id: true },
	});

    
	if (existingUser) {
		const alreadyMember = await prisma.organizationMember.findUnique({
			where: {
				organizationId_userId: {
					organizationId: orgId,
					userId: existingUser.id,
				},
			},
		});

		if (alreadyMember) {
			throw new AppError(
				httpStatus.CONFLICT,
				"This user is already a member of the organization.",
			);
		}
	}


    	// যদি workspaceId দেওয়া থাকে, তবে সেটি এই অর্গানাইজেশনের ভেতরের কি না যাচাই করা
	if (payload.workspaceId) {
		const workspace = await prisma.workspace.findFirst({
			where: {
				id: payload.workspaceId,
				organizationId: orgId,
			},
			select: { id: true },
		});

		if (!workspace) {
			throw new AppError(
				httpStatus.NOT_FOUND,
				"Workspace not found in this organization.",
			);
		}
	}

    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + INVITE_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    const workspaceRole = payload.workspaceId ? (payload.workspaceRole ?? WorkspaceRole.MEMBER) : null;

    // আগে থেকেই পেন্ডিং ইনভাইট থাকলে নতুন টোকেন ও মেয়াদ দিয়ে আপডেট (Resend)
	const existingInvite = await prisma.invite.findFirst({
		where: {
			organizationId: orgId,
			email,
			acceptedAt: null,
		},
	});


    const invite = existingInvite
		? await prisma.invite.update({
				where: { id: existingInvite.id },
				data: {
					orgRole,
					workspaceId: payload.workspaceId ?? null,
					workspaceRole,
					token,
					expiresAt,
				},
			})
		: await prisma.invite.create({
				data: {
					organizationId: orgId,
					workspaceId: payload.workspaceId ?? null,
					email,
					orgRole,
					workspaceRole,
					token,
					expiresAt,
				},
			});

	const inviteUrl = `${config.frontend_url || "http://localhost:3000"}/invite/${invite.token}`;

	if (config.node_env === "development") {
		console.log(`[DEV INVITE] ${email} -> ${inviteUrl}`);
	}


	// SMTP কনফিগার করা থাকলে ইমেইল পাঠানো (ফেইল করলে API ক্র্যাশ করবে না)
	try {
		if (config.smtp_user && config.smtp_password) {
			const templatePath = path.join(
				process.cwd(),
				"src/app/templates/org-invite.ejs",
			);
			const html = await ejs.renderFile(templatePath, {
				organizationName: organization.name,
				role: orgRole,
				inviteUrl,
				expirationDays: INVITE_EXPIRY_DAYS,
			});

			await transporter.sendMail({
				from: config.email_sender || "no-reply@sprintdesk.app",
				to: email,
				subject: `You are invited to join ${organization.name} on SprintDesk`,
				html,
			});
		}
	} catch (err) {
		console.warn("Invite email send failed (ignored):", err);
	}

	return {
		invite,
		inviteUrl,
	};

};


// ২. অর্গানাইজেশনের পেন্ডিং ইনভাইট লিস্ট দেখা
const getOrgInvites = async (orgId: string) => {
	const invites = await prisma.invite.findMany({
		where: {
			organizationId: orgId,
			acceptedAt: null,
		},
		include: {
			workspace: {
				select: { id: true, name: true, slug: true },
			},
		},
		orderBy: { createdAt: "desc" },
	});

	return invites;
};


// ৩. পেন্ডিং ইনভাইট বাতিল (Revoke) করা
const revokeInvite = async (orgId: string, inviteId: string) => {
	const invite = await prisma.invite.findFirst({
		where: {
			id: inviteId,
			organizationId: orgId,
		},
	});

	if (!invite) {
		throw new AppError(
			httpStatus.NOT_FOUND,
			"Invitation not found in this organization.",
		);
	}

	if (invite.acceptedAt) {
		throw new AppError(
			httpStatus.BAD_REQUEST,
			"Cannot revoke an invitation that has already been accepted.",
		);
	}

	await prisma.invite.delete({
		where: { id: invite.id },
	});

	return { message: "Invitation revoked successfully." };
};


// ৪. টোকেন দিয়ে ইনভাইটের প্রিভিউ দেখা (ফ্রন্টএন্ডে Accept পেজের জন্য)
const getInviteByToken = async (token: string) => {
	const invite = await prisma.invite.findUnique({
		where: { token },
		include: {
			organization: {
				select: { id: true, name: true, slug: true, logoUrl: true },
			},
			workspace: {
				select: { id: true, name: true, slug: true },
			},
		},
	});

	if (!invite) {
		throw new AppError(httpStatus.NOT_FOUND, "Invitation not found.");
	}

	if (invite.acceptedAt) {
		throw new AppError(
			httpStatus.BAD_REQUEST,
			"This invitation has already been accepted.",
		);
	}

	if (invite.expiresAt < new Date()) {
		throw new AppError(
			httpStatus.BAD_REQUEST,
			"This invitation has expired.",
		);
	}

	return {
		id: invite.id,
		email: invite.email,
		orgRole: invite.orgRole,
		workspaceRole: invite.workspaceRole,
		expiresAt: invite.expiresAt,
		organization: invite.organization,
		workspace: invite.workspace,
	};
};


// ৫. ইনভাইট Accept করা (অ্যাটমিক ট্রানজেকশন)
const acceptInvite = async (token: string, userId: string) => {
	const user = await prisma.user.findUnique({
		where: { id: userId },
		select: { id: true, email: true, status: true },
	});

	if (!user) {
		throw new AppError(httpStatus.NOT_FOUND, "User not found.");
	}

	const invite = await prisma.invite.findUnique({
		where: { token },
	});

	if (!invite) {
		throw new AppError(httpStatus.NOT_FOUND, "Invitation not found.");
	}

	if (invite.acceptedAt) {
		throw new AppError(
			httpStatus.BAD_REQUEST,
			"This invitation has already been accepted.",
		);
	}

	if (invite.expiresAt < new Date()) {
		throw new AppError(
			httpStatus.BAD_REQUEST,
			"This invitation has expired.",
		);
	}

	// নিরাপত্তা চেক: ইনভাইট করা ইমেইল ও লগইন করা ইউজারের ইমেইল অবশ্যই এক হতে হবে
	if (user.email.trim().toLowerCase() !== invite.email.trim().toLowerCase()) {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"This invitation was sent to a different email address.",
		);
	}

	const result = await prisma.$transaction(async (tx) => {
		const orgMember = await tx.organizationMember.upsert({
			where: {
				organizationId_userId: {
					organizationId: invite.organizationId,
					userId: user.id,
				},
			},
			create: {
				organizationId: invite.organizationId,
				userId: user.id,
				role: invite.orgRole,
			},
			update: {},
		});

		let workspaceMember = null;
		if (invite.workspaceId) {
			workspaceMember = await tx.workspaceMember.upsert({
				where: {
					workspaceId_userId: {
						workspaceId: invite.workspaceId,
						userId: user.id,
					},
				},
				create: {
					workspaceId: invite.workspaceId,
					userId: user.id,
					role: invite.workspaceRole ?? WorkspaceRole.MEMBER,
				},
				update: {},
			});
		}

		await tx.invite.update({
			where: { id: invite.id },
			data: { acceptedAt: new Date() },
		});

		return { orgMember, workspaceMember };
	});

	return result;
};



export const inviteService = {
	createInvite,
	getOrgInvites,
	revokeInvite,
	getInviteByToken,
	acceptInvite,
};