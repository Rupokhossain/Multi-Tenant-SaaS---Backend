import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync";
import { NextFunction, Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { attachmentService } from "./attachment.service";
import sendResponse from "../../utils/sendResponse";


const uploadTaskAttachment = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { taskId } = req.params;
		const userId = req.user?.userId as string;
		const file = req.file;
		if (!taskId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Task ID is required in params",
			);
		}
		if (!file) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Attachment file is required (field name: file).",
			);
		}
		const result = await attachmentService.uploadTaskAttachment(
			taskId as string,
			userId,
			file,
		);
		sendResponse(res, {
			success: true,
			statusCode: httpStatus.CREATED,
			message: "File attached to task successfully!",
			data: result,
		});
	},
);


const getTaskAttachments = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { taskId } = req.params;
		const userId = req.user?.userId as string;
		if (!taskId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Task ID is required in params",
			);
		}
		const result = await attachmentService.getTaskAttachments(
			taskId as string,
			userId,
		);
		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Task attachments retrieved successfully!",
			data: result,
		});
	},
);


const deleteAttachment = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { attachmentId } = req.params;
		const userId = req.user?.userId as string;
		if (!attachmentId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Attachment ID is required in params",
			);
		}
		await attachmentService.deleteAttachment(attachmentId as string, userId);
		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Attachment deleted successfully!",
			data: null,
		});
	},
);


export const attachmentController = {
	uploadTaskAttachment,
	getTaskAttachments,
	deleteAttachment,
};