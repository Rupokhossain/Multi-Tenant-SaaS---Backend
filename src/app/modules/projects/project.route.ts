import { Router } from "express";
import { checkWorkspaceRole } from "../../middlewares/checkWorkspaceRole";
import { UserRole, WorkspaceRole } from "../../../generated/prisma/enums";
import validateRequest from "../../middlewares/validateRequest";
import { projectValidation } from "./project.validation";
import { projectController } from "./project.controller";
import { auth } from "../../middlewares/checkAuth";
import { projectTaskRoutes } from "../task/task.routes";
import { projectAnalyticsRoutes } from "../analytics/analytics.route";


// ১. Workspace-এর ভেতর মাউন্ট হবে: /api/v1/workspaces/:workspaceId/projects
const wsProjectRouter = Router({ mergeParams: true });

wsProjectRouter.post(
	"/",
	checkWorkspaceRole(WorkspaceRole.ADMIN),
	validateRequest(projectValidation.createProjectSchema),
	projectController.createProject,
);

wsProjectRouter.get(
	"/",
	checkWorkspaceRole(),
	projectController.getWorkspaceProjects,
);

// ২. সরাসরি Project ও Workflow Column রাউট: /api/v1/projects
const projectRouter = Router();

projectRouter.use(auth(UserRole.USER, UserRole.SUPER_ADMIN));

projectRouter.get("/:projectId", projectController.getProjectById);

projectRouter.patch(
	"/:projectId",
	validateRequest(projectValidation.updateProjectSchema),
	projectController.updateProject,
);

projectRouter.delete("/:projectId", projectController.deleteProject);

// Configurable Workflow Columns
projectRouter.post(
	"/:projectId/columns",
	validateRequest(projectValidation.createColumnSchema),
	projectController.createColumn,
);

projectRouter.patch(
	"/:projectId/columns/reorder",
	validateRequest(projectValidation.reorderColumnsSchema),
	projectController.reorderColumns,
);

projectRouter.patch(
	"/:projectId/columns/:columnId",
	validateRequest(projectValidation.updateColumnSchema),
	projectController.updateColumn,
);

projectRouter.delete("/:projectId/columns/:columnId", projectController.deleteColumn);

projectRouter.use("/:projectId/tasks", projectTaskRoutes);

projectRouter.use("/:projectId/analytics", projectAnalyticsRoutes);

export const wsProjectRoutes = wsProjectRouter;
export const projectRoutes = projectRouter;