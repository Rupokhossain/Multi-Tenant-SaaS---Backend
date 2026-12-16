import { Router } from "express";
import { authRoutes } from "../modules/auth/auth.route";

const router = Router();

const moduleRoutes = [
	{
		path: "/auth",
		route: authRoutes,
	},
];

for (const route of moduleRoutes) {
	router.use(route.path, route.route);
}

export default router;
