import { NextFunction, Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { OrgRole } from "../../../generated/prisma/enums";
import httpStatus from "http-status";
import { AppError } from "../../utils/AppError";
import { inviteService } from "./invite.service";
import sendResponse from "../../utils/sendResponse";

const createInvite = catchAsync(
	async (req: Request, res: Response, next: NextFunction) => {
		const { orgId } = req.params;
		const actorRole = req.orgMember?.role as OrgRole;
		const payload = req.body;

		if (!orgId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Organization ID is required in params",
			);
		}

		const result = await inviteService.createInvite(
			orgId as string,
			actorRole,
			payload,
		);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.CREATED,
			message: "Invitation created successfully!",
			data: result,
		});
	},
);

const getOrgInvites = catchAsync(
	async (req: Request, res: Response, next: NextFunction) => {
		const { orgId } = req.params;

		if (!orgId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Organization ID is required in params",
			);
		}

		const result = await inviteService.getOrgInvites(orgId as string);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Pending invitations retrieved successfully!",
			data: result,
		});
	},
);

const revokeInvite = catchAsync(
	async (req: Request, res: Response, next: NextFunction) => {
		const { orgId, inviteId } = req.params;

		if (!orgId || !inviteId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Organization ID and Invite ID are required in params",
			);
		}

		await inviteService.revokeInvite(orgId as string, inviteId as string);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Invitation revoked successfully!",
			data: null,
		});
	},
);

const getInviteByToken = catchAsync(
	async (req: Request, res: Response, next: NextFunction) => {
		const { token } = req.params;

		if (!token) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Invite token is required in params",
			);
		}

		const result = await inviteService.getInviteByToken(token as string);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Invitation details retrieved successfully!",
			data: result,
		});
	},
);

const acceptInvite = catchAsync(
	async (req: Request, res: Response, next: NextFunction) => {
		const { token } = req.params;
		const userId = req.user?.userId as string;

		if (!token) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Invite token is required in params",
			);
		}

		const result = await inviteService.acceptInvite(token as string, userId);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Invitation accepted successfully!",
			data: result,
		});
	},
);

export const inviteController = {
	createInvite,
	getOrgInvites,
	revokeInvite,
	getInviteByToken,
	acceptInvite,
};