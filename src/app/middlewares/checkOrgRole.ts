import { NextFunction, Request, Response } from "express";
import { OrgRole } from "../../generated/prisma/enums";
import { catchAsync } from "../utils/catchAsync";
import { AppError } from "../utils/AppError";
import httpStatus from "http-status";

export interface RequestOrgMember {
    organizationId: string;
    role: OrgRole
}

declare global {
	namespace Express {
		interface Request {
			orgMember?: RequestOrgMember;
		}
	}
}


export const checkOrgaRole = (...requiredRoles: OrgRole[]) => {
    return catchAsync(
        async(req: Request, res: Response, next: NextFunction) => {
            if(!req.user?.userId) {
                throw new AppError(httpStatus.UNAUTHORIZED, "Authentication required.")
            }

            const rawOrgId = req.params.orgId;
            const orgId = Array.isArray(rawOrgId) ? rawOrgId[0] : rawOrgId;
        }
    )
}