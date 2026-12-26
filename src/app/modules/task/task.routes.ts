import { Router } from "express";
import validateRequest from "../../middlewares/validateRequest";
import { taskValidation } from "./task.validation";
import { taskController } from "./task.controller";
import { auth } from "../../middlewares/checkAuth";
import { UserRole } from "../../../generated/prisma/enums";
import { taskCommentRoutes } from "../comment/comment.route";
import { taskAttachmentRoutes } from "../attachment/attachment.route";

// ১. প্রজেক্টের ভেতর মাউন্ট হবে: /api/v1/projects/:projectId/tasks
const projectTaskRouter = Router({ mergeParams: true });

projectTaskRouter.post(
  "/",
  validateRequest(taskValidation.createTaskSchema),
  taskController.createTask,
);

projectTaskRouter.get("/", taskController.getProjectTasks);
projectTaskRouter.get("/export", taskController.exportProjectTasks);

// ২. সরাসরি Task রাউট: /api/v1/tasks
const taskRouter = Router();

taskRouter.use(auth(UserRole.USER, UserRole.SUPER_ADMIN));

taskRouter.get("/:taskId", taskController.getTaskById);

taskRouter.patch(
  "/:taskId",
  validateRequest(taskValidation.updateTaskSchema),
  taskController.updateTask,
);

taskRouter.patch(
  "/:taskId/move",
  validateRequest(taskValidation.moveTaskSchema),
  taskController.moveTask,
);

taskRouter.delete("/:taskId", taskController.deleteTask);

taskRouter.get("/:taskId/activities", taskController.getTaskActivities);

taskRouter.use("/:taskId/comments", taskCommentRoutes);

taskRouter.use("/:taskId/attachments", taskAttachmentRoutes);

export const projectTaskRoutes = projectTaskRouter;
export const taskRoutes = taskRouter;
