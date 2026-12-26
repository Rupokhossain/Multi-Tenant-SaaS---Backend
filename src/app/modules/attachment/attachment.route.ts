import { Router } from "express";
import { uploadAttachment } from "../../middlewares/upload";
import { attachmentController } from "./attachment.controller";
import { auth } from "../../middlewares/checkAuth";
import { UserRole } from "../../../generated/prisma/enums";


// ১. Task-এর ভেতরে মাউন্ট হবে: /api/v1/tasks/:taskId/attachments
const taskAttachmentRouter = Router({ mergeParams: true });
taskAttachmentRouter.post(
	"/",
	uploadAttachment.single("file"),
	attachmentController.uploadTaskAttachment,
);
taskAttachmentRouter.get("/", attachmentController.getTaskAttachments);
// ২. সরাসরি Attachment রাউট: /api/v1/attachments
const attachmentRouter = Router();
attachmentRouter.use(auth(UserRole.USER, UserRole.SUPER_ADMIN));
attachmentRouter.delete("/:attachmentId", attachmentController.deleteAttachment);
export const taskAttachmentRoutes = taskAttachmentRouter;
export const attachmentRoutes = attachmentRouter;