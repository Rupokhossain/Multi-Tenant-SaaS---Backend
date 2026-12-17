import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync";
import { NextFunction, Request, Response } from "express";
import { organizationService } from "./organization.service";
import sendResponse from "../../utils/sendResponse";
import { AppError } from "../../utils/AppError";

const createOrganization = catchAsync(async (req: Request, res: Response) => {
  const result = await organizationService.createOrganization(
    req.user!.userId,
    req.body,
  );

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    success: true,
    message: "Organization created successfully!",
    data: result,
  });
});

const getMyOrganizations = catchAsync(async (req: Request, res: Response) => {
  const result = await organizationService.getMyOrganizations(req.user!.userId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Organizations retrieved successfully!",
    data: result,
  });
});

const getOrganizationById = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    const { orgId } = req.params;
    const userId = req.user?.userId as string;

    if (!orgId) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Organization ID is required in params",
      );
    }

    const result = await organizationService.getOrganizationById(
      orgId as string,
      userId,
    );

    sendResponse(res, {
      success: true,
      statusCode: httpStatus.OK,
      message: "Organization details retrieved successfully!",
      data: result,
    });
  },
);

const updateOrganization = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    const { orgId } = req.params;
    const payload = req.body;

    if (!orgId) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Organization ID is required in params",
      );
    }

    const result = await organizationService.updateOrganization(
      orgId as string,
      payload,
    );

    sendResponse(res, {
      success: true,
      statusCode: httpStatus.OK,
      message: "Organization updated successfully!",
      data: result,
    });
  },
);

const deleteOrganization = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    const { orgId } = req.params;

    if (!orgId) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Organization ID is required in params",
      );
    }

    await organizationService.deleteOrganization(orgId as string);

    sendResponse(res, {
      success: true,
      statusCode: httpStatus.OK,
      message: "Organization deleted successfully!",
      data: null,
    });
  },
);

const getOrganizationMembers = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    const { orgId } = req.params;

    if (!orgId) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Organization ID is required in params",
      );
    }

    const result = await organizationService.getOrganizationMembers(
      orgId as string,
    );

    sendResponse(res, {
      success: true,
      statusCode: httpStatus.OK,
      message: "Organization members retrieved successfully!",
      data: result,
    });
  },
);


const updateMemberRole = catchAsync(
	async (req: Request, res: Response, next: NextFunction) => {
		const { orgId, userId } = req.params;
		const payload = req.body;

		if (!orgId || !userId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Organization ID and User ID are required in params",
			);
		}

		const result = await organizationService.updateMemberRole(
			orgId as string,
			userId as string,
			payload,
		);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Member role updated successfully!",
			data: result,
		});
	},
);

const removeMember = catchAsync(
	async (req: Request, res: Response, next: NextFunction) => {
		const { orgId, userId } = req.params;
		const actorUserId = req.user?.userId as string;

		if (!orgId || !userId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Organization ID and User ID are required in params",
			);
		}

		await organizationService.removeMember(
			orgId as string,
			userId as string,
			actorUserId,
		);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Member removed from organization successfully!",
			data: null,
		});
	},
);


export const organizationController = {
	createOrganization,
	getMyOrganizations,
	getOrganizationById,
	updateOrganization,
	deleteOrganization,
	getOrganizationMembers,
	updateMemberRole,
	removeMember,
};
