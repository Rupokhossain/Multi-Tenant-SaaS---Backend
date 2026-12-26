import { Router } from "express";
import validateRequest from "../../middlewares/validateRequest";
import { commentValidation } from "./comment.validation";
import { commentController } from "./comment.controller";
import { auth } from "../../middlewares/checkAuth";
import { UserRole } from "../../../generated/prisma/enums";

// ১. Task-এর ভেতরে মাউন্ট হবে: /api/v1/tasks/:taskId/comments
const taskCommentRouter = Router({ mergeParams: true });

taskCommentRouter.post(
	"/",
	validateRequest(commentValidation.createCommentSchema),
	commentController.createComment,
);

taskCommentRouter.get("/", commentController.getTaskComments);

// ২. সরাসরি Comment রাউট: /api/v1/comments
const commentRouter = Router();

commentRouter.use(auth(UserRole.USER, UserRole.SUPER_ADMIN));

commentRouter.patch(
	"/:commentId",
	validateRequest(commentValidation.updateCommentSchema),
	commentController.updateComment,
);

commentRouter.delete("/:commentId", commentController.deleteComment);

export const taskCommentRoutes = taskCommentRouter;
export const commentRoutes = commentRouter;