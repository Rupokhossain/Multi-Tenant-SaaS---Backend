import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync";
import { NextFunction, Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { projectService } from "./project.service";
import sendResponse from "../../utils/sendResponse";

const createProject = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    const { workspaceId } = req.params;
    const payload = req.body;

    if (!workspaceId) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Workspace ID is required in params",
      );
    }

    const result = await projectService.createProject(
      workspaceId as string,
      payload,
    );

    sendResponse(res, {
      success: true,
      statusCode: httpStatus.CREATED,
      message: "Project created with default workflow columns!",
      data: result,
    });
  },
);

const getWorkspaceProjects = catchAsync(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { workspaceId } = req.params;
    const includeArchived = req.query.includeArchived === "true";

    if (!workspaceId) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Workspace ID is required in params",
      );
    }

    const result = await projectService.getWorkspaceProjects(
      workspaceId as string,
      includeArchived,
    );

    sendResponse(res, {
      success: true,
      statusCode: httpStatus.OK,
      message: "Projects retrieved successfully!",
      data: result,
    });
  },
);

const getProjectById = catchAsync(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { projectId } = req.params;
    const userId = req.user?.userId as string;

    if (!projectId) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Project ID is required in params",
      );
    }

    const result = await projectService.getProjectById(
      projectId as string,
      userId,
    );

    sendResponse(res, {
      success: true,
      statusCode: httpStatus.OK,
      message: "Project details retrieved successfully!",
      data: result,
    });
  },
);

const updateProject = catchAsync(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { projectId } = req.params;
    const userId = req.user?.userId as string;
    const payload = req.body;

    if (!projectId) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Project ID is required in params",
      );
    }

    const result = await projectService.updateProject(
      projectId as string,
      userId,
      payload,
    );

    sendResponse(res, {
      success: true,
      statusCode: httpStatus.OK,
      message: "Project updated successfully!",
      data: result,
    });
  },
);

const deleteProject = catchAsync(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { projectId } = req.params;
    const userId = req.user?.userId as string;

    if (!projectId) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Project ID is required in params",
      );
    }

    await projectService.deleteProject(projectId as string, userId);

    sendResponse(res, {
      success: true,
      statusCode: httpStatus.OK,
      message: "Project deleted successfully!",
      data: null,
    });
  },
);

const createColumn = catchAsync(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { projectId } = req.params;
    const userId = req.user?.userId as string;
    const payload = req.body;

    if (!projectId) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Project ID is required in params",
      );
    }

    const result = await projectService.createColumn(
      projectId as string,
      userId,
      payload,
    );

    sendResponse(res, {
      success: true,
      statusCode: httpStatus.CREATED,
      message: "Workflow column created successfully!",
      data: result,
    });
  },
);

const updateColumn = catchAsync(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { projectId, columnId } = req.params;
    const userId = req.user?.userId as string;
    const payload = req.body;

    if (!projectId || !columnId) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Project ID and Column ID are required in params",
      );
    }

    const result = await projectService.updateColumn(
      projectId as string,
      columnId as string,
      userId,
      payload,
    );

    sendResponse(res, {
      success: true,
      statusCode: httpStatus.OK,
      message: "Workflow column updated successfully!",
      data: result,
    });
  },
);

const reorderColumns = catchAsync(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { projectId } = req.params;
    const userId = req.user?.userId as string;
    const payload = req.body;

    if (!projectId) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Project ID is required in params",
      );
    }

    const result = await projectService.reorderColumns(
      projectId as string,
      userId,
      payload,
    );

    sendResponse(res, {
      success: true,
      statusCode: httpStatus.OK,
      message: "Workflow columns reordered successfully!",
      data: result,
    });
  },
);

const deleteColumn = catchAsync(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { projectId, columnId } = req.params;
    const userId = req.user?.userId as string;

    if (!projectId || !columnId) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Project ID and Column ID are required in params",
      );
    }

    await projectService.deleteColumn(
      projectId as string,
      columnId as string,
      userId,
    );

    sendResponse(res, {
      success: true,
      statusCode: httpStatus.OK,
      message: "Workflow column deleted successfully!",
      data: null,
    });
  },
);

export const projectController = {
  createProject,
  getWorkspaceProjects,
  getProjectById,
  updateProject,
  deleteProject,
  createColumn,
  updateColumn,
  reorderColumns,
  deleteColumn,
};
