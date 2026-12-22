import { Router } from "express";
import { checkOrgRole } from "../../middlewares/checkOrgRole";
import { OrgRole, UserRole } from "../../../generated/prisma/enums";
import validateRequest from "../../middlewares/validateRequest";
import { inviteValidation } from "./invite.validation";
import { inviteController } from "./invite.controller";
import { auth } from "../../middlewares/checkAuth";

// ১. Organization-এর ভেতরে মাউন্ট করার রাউটার: /api/v1/orgs/:orgId/invites
const orgInviteRouter = Router({ mergeParams: true });

orgInviteRouter.post(
	"/",
	checkOrgRole(OrgRole.ORG_OWNER, OrgRole.ORG_ADMIN),
	validateRequest(inviteValidation.createInviteSchema),
	inviteController.createInvite,
);

orgInviteRouter.get(
	"/",
	checkOrgRole(OrgRole.ORG_OWNER, OrgRole.ORG_ADMIN),
	inviteController.getOrgInvites,
);

orgInviteRouter.delete(
	"/:inviteId",
	checkOrgRole(OrgRole.ORG_OWNER, OrgRole.ORG_ADMIN),
	inviteController.revokeInvite,
);

// ২. সরাসরি ইনভাইট টোকেন রাউটার: /api/v1/invites
const inviteRouter = Router();

inviteRouter.get("/:token", inviteController.getInviteByToken);

inviteRouter.post(
	"/:token/accept",
	auth(UserRole.USER, UserRole.SUPER_ADMIN),
	inviteController.acceptInvite,
);

export const orgInviteRoutes = orgInviteRouter;
export const inviteRoutes = inviteRouter;