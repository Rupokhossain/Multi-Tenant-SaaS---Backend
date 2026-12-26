import type { NextFunction, Request, Response } from "express";
import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync";
import { AppError } from "../../utils/AppError";
import { analyticsService } from "./analytics.service";
import sendResponse from "../../utils/sendResponse";

const getWorkspaceAnalytics = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { workspaceId } = req.params;

		if (!workspaceId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Workspace ID is required in params",
			);
		}

		const result = await analyticsService.getWorkspaceAnalytics(
			workspaceId as string,
		);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Workspace analytics retrieved successfully!",
			data: result,
		});
	},
);

const getProjectAnalytics = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { projectId } = req.params;
		const userId = req.user?.userId as string;

		if (!projectId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Project ID is required in params",
			);
		}

		const result = await analyticsService.getProjectAnalytics(
			projectId as string,
			userId,
		);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Project analytics retrieved successfully!",
			data: result,
		});
	},
);

export const analyticsController = {
	getWorkspaceAnalytics,
	getProjectAnalytics,
};