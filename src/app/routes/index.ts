import { Router } from "express";
import { authRoutes } from "../modules/auth/auth.route";
import { organizationRoutes } from "../modules/organization/organization.route";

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
];

for (const route of moduleRoutes) {
	router.use(route.path, route.route);
}

export default router;
