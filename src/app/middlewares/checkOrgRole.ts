import { NextFunction, Request, Response } from "express";
import { OrgRole } from "../../generated/prisma/enums";
import { catchAsync } from "../utils/catchAsync";
import { AppError } from "../utils/AppError";
import httpStatus from "http-status";
import { prisma } from "../lib/prisma";

export interface RequestOrgMember {
  organizationId: string;
  role: OrgRole;
}

declare global {
  namespace Express {
    interface Request {
      orgMember?: RequestOrgMember;
    }
  }
}

export const checkOrgRole = (...requiredRoles: OrgRole[]) => {
  return catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user?.userId) {
      throw new AppError(httpStatus.UNAUTHORIZED, "Authentication required.");
    }

    const rawOrgId = req.params.orgId;
    const orgId = Array.isArray(rawOrgId) ? rawOrgId[0] : rawOrgId;

    if (!orgId) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Organization ID is required.",
      );
    }

    const membership = await prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: orgId,
          userId: req.user.userId,
        },
      },
    });

    if (!membership) {
      throw new AppError(
        httpStatus.FORBIDDEN,
        "You do not belong to this organization.",
      );
    }

    if (requiredRoles.length && !requiredRoles.includes(membership.role)) {
      throw new AppError(
        httpStatus.FORBIDDEN,
        "You do not have permission to perform this action in this organization.",
      );
    }

    req.orgMember = {
      organizationId: orgId,
      role: membership.role,
    };

    next();
  });
};
