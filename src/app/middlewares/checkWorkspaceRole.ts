import { NextFunction, Request, Response } from "express";
import { WorkspaceRole } from "../../generated/prisma/enums";
import { catchAsync } from "../utils/catchAsync";
import httpStatus from "http-status";
import { AppError } from "../utils/AppError";
import { prisma } from "../lib/prisma";

export interface RequestWorkspaceMember {
	workspaceId: string;
	organizationId: string;
	role: WorkspaceRole;
}


declare global {
	namespace Express {
		interface Request {
			workspaceMember?: RequestWorkspaceMember;
		}
	}
}



export const checkWorkspaceRole = (...requiredRoles: WorkspaceRole[]) => {
    return catchAsync(
		async (req: Request, res: Response, next: NextFunction) => {
            if (!req.user?.userId) {
				throw new AppError(
					httpStatus.UNAUTHORIZED,
					"Authentication required.",
				);
			}

            			const rawWorkspaceId = req.params.workspaceId;
			const workspaceId = Array.isArray(rawWorkspaceId)
				? rawWorkspaceId[0]
				: rawWorkspaceId;

			if (!workspaceId) {
				throw new AppError(
					httpStatus.BAD_REQUEST,
					"Workspace ID is required.",
				);
			}

            const membership = await prisma.workspaceMember.findUnique({
				where: {
					workspaceId_userId: {
						workspaceId,
						userId: req.user.userId,
					},
				},
				include: {
					workspace: {
						select: { organizationId: true },
					},
				},
			});

            		if (!membership) {
				throw new AppError(
					httpStatus.FORBIDDEN,
					"You do not have access to this workspace.",
				);
			}

            			if (requiredRoles.length && !requiredRoles.includes(membership.role)) {
				throw new AppError(
					httpStatus.FORBIDDEN,
					"You do not have permission to perform this action in this workspace.",
				);
			}

            			req.workspaceMember = {
				workspaceId,
				organizationId: membership.workspace.organizationId,
				role: membership.role,
			};

            next()

        }
    )
}