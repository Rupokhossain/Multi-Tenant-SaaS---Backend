import type { NextFunction, Request, Response } from "express";
import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync";
import { AppError } from "../../utils/AppError";
import { commentService } from "./comment.service";
import sendResponse from "../../utils/sendResponse";



const createComment = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { taskId } = req.params;
		const userId = req.user?.userId as string;
		const payload = req.body;

		if (!taskId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Task ID is required in params",
			);
		}

		const result = await commentService.createComment(
			taskId as string,
			userId,
			payload,
		);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.CREATED,
			message: "Comment added successfully!",
			data: result,
		});
	},
);

const getTaskComments = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { taskId } = req.params;
		const userId = req.user?.userId as string;

		if (!taskId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Task ID is required in params",
			);
		}

		const result = await commentService.getTaskComments(
			taskId as string,
			userId,
		);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Comments retrieved successfully!",
			data: result,
		});
	},
);

const updateComment = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { commentId } = req.params;
		const userId = req.user?.userId as string;
		const payload = req.body;

		if (!commentId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Comment ID is required in params",
			);
		}

		const result = await commentService.updateComment(
			commentId as string,
			userId,
			payload,
		);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Comment updated successfully!",
			data: result,
		});
	},
);

const deleteComment = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { commentId } = req.params;
		const userId = req.user?.userId as string;

		if (!commentId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Comment ID is required in params",
			);
		}

		await commentService.deleteComment(commentId as string, userId);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Comment deleted successfully!",
			data: null,
		});
	},
);

export const commentController = {
	createComment,
	getTaskComments,
	updateComment,
	deleteComment,
};