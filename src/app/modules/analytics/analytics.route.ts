import { Router } from "express";
import { checkWorkspaceRole } from "../../middlewares/checkWorkspaceRole";
import { analyticsController } from "./analytics.controller";

// ১. Workspace-এর ভেতর মাউন্ট হবে: /api/v1/workspaces/:workspaceId/analytics
const wsAnalyticsRouter = Router({ mergeParams: true });

wsAnalyticsRouter.get(
	"/",
	checkWorkspaceRole(),
	analyticsController.getWorkspaceAnalytics,
);

// ২. Project-এর ভেতর মাউন্ট হবে: /api/v1/projects/:projectId/analytics
const projectAnalyticsRouter = Router({ mergeParams: true });

projectAnalyticsRouter.get("/", analyticsController.getProjectAnalytics);

export const wsAnalyticsRoutes = wsAnalyticsRouter;
export const projectAnalyticsRoutes = projectAnalyticsRouter;