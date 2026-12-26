import type { NextFunction, Request, Response } from "express";
import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync";
import { AppError } from "../../utils/AppError";
import { taskService } from "./task.service";
import sendResponse from "../../utils/sendResponse";
import { ITaskQuery } from "./task.interface";


const createTask = catchAsync(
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

		const result = await taskService.createTask(
			projectId as string,
			userId,
			payload,
		);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.CREATED,
			message: "Task created successfully!",
			data: result,
		});
	},
);

const getProjectTasks = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { projectId } = req.params;
		const userId = req.user?.userId as string;
		const query = req.query as unknown as ITaskQuery;

		if (!projectId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Project ID is required in params",
			);
		}

		const result = await taskService.getProjectTasks(
			projectId as string,
			userId,
			query,
		);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Tasks retrieved successfully!",
			data: result,
		});
	},
);

const getTaskById = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { taskId } = req.params;
		const userId = req.user?.userId as string;

		if (!taskId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Task ID is required in params",
			);
		}

		const result = await taskService.getTaskById(taskId as string, userId);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Task details retrieved successfully!",
			data: result,
		});
	},
);

const updateTask = catchAsync(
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

		const result = await taskService.updateTask(
			taskId as string,
			userId,
			payload,
		);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Task updated successfully!",
			data: result,
		});
	},
);

const moveTask = catchAsync(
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

		const result = await taskService.moveTask(
			taskId as string,
			userId,
			payload,
		);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Task moved successfully!",
			data: result,
		});
	},
);

const deleteTask = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { taskId } = req.params;
		const userId = req.user?.userId as string;

		if (!taskId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Task ID is required in params",
			);
		}

		await taskService.deleteTask(taskId as string, userId);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Task deleted successfully!",
			data: null,
		});
	},
);

const getTaskActivities = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { taskId } = req.params;
		const userId = req.user?.userId as string;

		if (!taskId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Task ID is required in params",
			);
		}

		const result = await taskService.getTaskActivities(
			taskId as string,
			userId,
		);

		sendResponse(res, {
			success: true,
			statusCode: httpStatus.OK,
			message: "Task activities retrieved successfully!",
			data: result,
		});
	},
);


const exportProjectTasks = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { projectId } = req.params;
		const userId = req.user?.userId as string;

		if (!projectId) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Project ID is required in params",
			);
		}

		const result = await taskService.exportProjectTasksCsv(
			projectId as string,
			userId,
		);

		res.setHeader("Content-Type", "text/csv; charset=utf-8");
		res.setHeader(
			"Content-Disposition",
			`attachment; filename="${result.fileName}"`,
		);
		res.status(httpStatus.OK).send(result.csvContent);
	},
);



export const taskController = {
	createTask,
	getProjectTasks,
	getTaskById,
	updateTask,
	moveTask,
	deleteTask,
	getTaskActivities,
	exportProjectTasks
};