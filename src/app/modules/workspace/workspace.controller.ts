import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync";
import { NextFunction, Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { workspaceService } from "./workspace.service";
import sendResponse from "../../utils/sendResponse";



const createWorkspace = catchAsync(
	async (req: Request, res: Response, next: NextFunction) => {
		const { orgId } = req.params;
		const userId = req.user?.userId as string;
		const payload = req.body;
		if (!orgId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Organization ID is required in params",
			);
		}
		const result = await workspaceService.createWorkspace(
			orgId as string,
			userId,
			payload,
		);
		sendResponse(res, {
			success: true,
			statusCode: httpStatus.CREATED,
			message: "Workspace created successfully!",
			data: result,
		});
	},
);
const getMyWorkspacesInOrg = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { orgId } = req.params;
		const userId = req.user?.userId as string;
		if (!orgId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Organization ID is required in params",
			);
		}
		const result = await workspaceService.getMyWorkspacesInOrg(
			orgId as string,
			userId,
		);
		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Workspaces retrieved successfully!",
			data: result,
		});
	},
);
const getWorkspaceById = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { workspaceId } = req.params;
		const userId = req.user?.userId as string;
		if (!workspaceId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Workspace ID is required in params",
			);
		}
		const result = await workspaceService.getWorkspaceById(
			workspaceId as string,
			userId,
		);
		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Workspace details retrieved successfully!",
			data: result,
		});
	},
);
const updateWorkspace = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { workspaceId } = req.params;
		const payload = req.body;
		if (!workspaceId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Workspace ID is required in params",
			);
		}
		const result = await workspaceService.updateWorkspace(
			workspaceId as string,
			payload,
		);
		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Workspace updated successfully!",
			data: result,
		});
	},
);
const deleteWorkspace = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { workspaceId } = req.params;
		if (!workspaceId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Workspace ID is required in params",
			);
		}
		await workspaceService.deleteWorkspace(workspaceId as string);
		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Workspace deleted successfully!",
			data: null,
		});
	},
);
const getWorkspaceMembers = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { workspaceId } = req.params;
		if (!workspaceId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Workspace ID is required in params",
			);
		}
		const result = await workspaceService.getWorkspaceMembers(
			workspaceId as string,
		);
		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Workspace members retrieved successfully!",
			data: result,
		});
	},
);
const addWorkspaceMember = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { workspaceId } = req.params;
		const organizationId = req.workspaceMember?.organizationId as string;
		const payload = req.body;
		if (!workspaceId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Workspace ID is required in params",
			);
		}
		const result = await workspaceService.addWorkspaceMember(
			workspaceId as string,
			organizationId,
			payload,
		);
		sendResponse(res, {
			success: true,
			statusCode: httpStatus.CREATED,
			message: "Member added to workspace successfully!",
			data: result,
		});
	},
);
const updateWorkspaceMemberRole = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { workspaceId, userId } = req.params;
		const payload = req.body;
		if (!workspaceId || !userId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Workspace ID and User ID are required in params",
			);
		}
		const result = await workspaceService.updateWorkspaceMemberRole(
			workspaceId as string,
			userId as string,
			payload,
		);
		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Workspace member role updated successfully!",
			data: result,
		});
	},
);
const removeWorkspaceMember = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { workspaceId, userId } = req.params;
		const actorUserId = req.user?.userId as string;
		if (!workspaceId || !userId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Workspace ID and User ID are required in params",
			);
		}
		await workspaceService.removeWorkspaceMember(
			workspaceId as string,
			userId as string,
			actorUserId,
		);
		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Member removed from workspace successfully!",
			data: null,
		});
	},
);
export const workspaceController = {
	createWorkspace,
	getMyWorkspacesInOrg,
	getWorkspaceById,
	updateWorkspace,
	deleteWorkspace,
	getWorkspaceMembers,
	addWorkspaceMember,
	updateWorkspaceMemberRole,
	removeWorkspaceMember,
};