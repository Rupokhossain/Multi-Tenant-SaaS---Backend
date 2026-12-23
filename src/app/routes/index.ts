import { Router } from "express";
import { authRoutes } from "../modules/auth/auth.route";
import { organizationRoutes } from "../modules/organization/organization.route";
import { inviteRoutes } from "../modules/invite/invite.route";
import { workspaceRoutes } from "../modules/workspace/workspace.route";
import { projectRoutes } from "../modules/projects/project.route";

const router = Router();

const moduleRoutes = [
  {
    path: "/auth",
    route: authRoutes,
  },
  {
    path: "/orgs",
    route: organizationRoutes,
  },
  {
    path: "/invites",
    route: inviteRoutes,
  },
  {
    path: "/workspaces",
    route: workspaceRoutes,
  },
  {
	path: "/projects",
	route: projectRoutes,
},
];

for (const route of moduleRoutes) {
  router.use(route.path, route.route);
}

export default router;
