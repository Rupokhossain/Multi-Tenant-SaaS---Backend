import { Router } from "express";
import { OrgRole, UserRole, WorkspaceRole } from "../../../generated/prisma/enums";
import { checkOrgRole } from "../../middlewares/checkOrgRole";
import validateRequest from "../../middlewares/validateRequest";
import { workspaceController } from "./workspace.controller";
import { workspaceValidation } from "./workspace.validation";
import { auth } from "../../middlewares/checkAuth";
import { checkWorkspaceRole } from "../../middlewares/checkWorkspaceRole";
import { wsProjectRoutes } from "../projects/project.route";
import { wsAnalyticsRoutes } from "../analytics/analytics.route";



// ১. Organization-এর ভেতরে মাউন্ট হবে: /api/v1/orgs/:orgId/workspaces
const orgWorkspaceRouter = Router({ mergeParams: true });

orgWorkspaceRouter.post(
	"/",
	checkOrgRole(OrgRole.ORG_OWNER, OrgRole.ORG_ADMIN),
	validateRequest(workspaceValidation.createWorkspaceSchema),
	workspaceController.createWorkspace,
);

orgWorkspaceRouter.get(
	"/",
	checkOrgRole(), // Org-এর যেকোনো মেম্বার কল করতে পারবে, তবে শুধু নিজের Joined Workspace দেখবে
	workspaceController.getMyWorkspacesInOrg,
);

// ২. সরাসরি Workspace রাউট: /api/v1/workspaces
const workspaceRouter = Router();

workspaceRouter.use(auth(UserRole.USER, UserRole.SUPER_ADMIN));

workspaceRouter.get(
	"/:workspaceId",
	checkWorkspaceRole(),
	workspaceController.getWorkspaceById,
);

workspaceRouter.patch(
	"/:workspaceId",
	checkWorkspaceRole(WorkspaceRole.ADMIN),
	validateRequest(workspaceValidation.updateWorkspaceSchema),
	workspaceController.updateWorkspace,
);

workspaceRouter.delete(
	"/:workspaceId",
	checkWorkspaceRole(WorkspaceRole.ADMIN),
	workspaceController.deleteWorkspace,
);

workspaceRouter.get(
	"/:workspaceId/members",
	checkWorkspaceRole(),
	workspaceController.getWorkspaceMembers,
);

workspaceRouter.post(
	"/:workspaceId/members",
	checkWorkspaceRole(WorkspaceRole.ADMIN),
	validateRequest(workspaceValidation.addWorkspaceMemberSchema),
	workspaceController.addWorkspaceMember,
);

workspaceRouter.patch(
	"/:workspaceId/members/:userId/role",
	checkWorkspaceRole(WorkspaceRole.ADMIN),
	validateRequest(workspaceValidation.updateWorkspaceMemberRoleSchema),
	workspaceController.updateWorkspaceMemberRole,
);

workspaceRouter.delete(
	"/:workspaceId/members/:userId",
	checkWorkspaceRole(WorkspaceRole.ADMIN),
	workspaceController.removeWorkspaceMember,
);

workspaceRouter.use("/:workspaceId/projects", wsProjectRoutes);

workspaceRouter.use("/:workspaceId/analytics", wsAnalyticsRoutes);

export const orgWorkspaceRoutes = orgWorkspaceRouter;
export const workspaceRoutes = workspaceRouter;