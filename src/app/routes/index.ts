import { Router } from "express";
import { authRoutes } from "../modules/auth/auth.route";
import { organizationRoutes } from "../modules/organization/organization.route";
import { inviteRoutes } from "../modules/invite/invite.route";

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
];

for (const route of moduleRoutes) {
	router.use(route.path, route.route);
}

export default router;

