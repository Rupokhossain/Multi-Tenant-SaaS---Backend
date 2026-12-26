import type { NextFunction, Request, Response } from "express";
import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync";
import { notificationService } from "./notification.service";
import sendResponse from "../../utils/sendResponse";
import { AppError } from "../../utils/AppError";


const getMyNotifications = catchAsync(
	async (req: Request, res: Response, next: NextFunction) => {
		const userId = req.user?.userId as string;
		const unreadOnly = req.query.unreadOnly === "true";

		const result = await notificationService.getMyNotifications(
			userId,
			unreadOnly,
		);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Notifications retrieved successfully!",
			data: result,
		});
	},
);


const markAsRead = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { notificationId } = req.params;
		const userId = req.user?.userId as string;

		if (!notificationId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Notification ID is required in params",
			);
		}

		const result = await notificationService.markAsRead(
			notificationId as string,
			userId,
		);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Notification marked as read!",
			data: result,
		});
	},
);


const markAllAsRead = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const userId = req.user?.userId as string;

		const result = await notificationService.markAllAsRead(userId);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "All notifications marked as read!",
			data: result,
		});
	},
);

export const notificationController = {
	getMyNotifications,
	markAsRead,
	markAllAsRead,
};