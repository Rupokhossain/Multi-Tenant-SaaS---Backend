import { Router } from "express";
import { OrgRole, UserRole } from "../../../generated/prisma/enums";
import { auth } from "../../middlewares/checkAuth";
import { checkOrgRole } from "../../middlewares/checkOrgRole";
import { validateRequest } from "../../middlewares/validateRequest";
import { organizationController } from "./organization.controller";
import { organizationValidation } from "./organization.validation";
import { orgInviteRoutes } from "../invite/invite.route";
import { orgWorkspaceRoutes } from "../workspace/workspace.route";

const router = Router();

router.use(auth(UserRole.USER, UserRole.SUPER_ADMIN));

router.post(
	"/",
	validateRequest(organizationValidation.createOrganizationSchema),
	organizationController.createOrganization,
);

router.get("/", organizationController.getMyOrganizations);

router.get(
	"/:orgId",
	checkOrgRole(),
	organizationController.getOrganizationById,
);

router.patch(
	"/:orgId",
	checkOrgRole(OrgRole.ORG_OWNER, OrgRole.ORG_ADMIN),
	validateRequest(organizationValidation.updateOrganizationSchema),
	organizationController.updateOrganization,
);

router.delete(
	"/:orgId",
	checkOrgRole(OrgRole.ORG_OWNER),
	organizationController.deleteOrganization,
);

router.get(
	"/:orgId/members",
	checkOrgRole(),
	organizationController.getOrganizationMembers,
);

router.patch(
	"/:orgId/members/:userId/role",
	checkOrgRole(OrgRole.ORG_OWNER),
	validateRequest(organizationValidation.updateOrgMemberRoleSchema),
	organizationController.updateMemberRole,
);

router.delete(
	"/:orgId/members/:userId",
	checkOrgRole(OrgRole.ORG_OWNER),
	organizationController.removeMember,
);

export const organizationRoutes = router;

router.use("/:orgId/invites", orgInviteRoutes);
router.use("/:orgId/workspaces", orgWorkspaceRoutes);

  

  

  