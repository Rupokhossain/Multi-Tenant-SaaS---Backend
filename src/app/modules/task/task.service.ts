import httpStatus from "http-status";
import { ColumnCategory, WorkspaceRole } from "../../../generated/prisma/enums";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";
import { ICreateTaskPayload, IMoveTaskPayload, ITaskQuery, IUpdateTaskPayload } from "./task.interface";
import { Prisma } from "../../../generated/prisma/client";


const userSelect = {
	id: true,
	name: true,
	email: true,
	avatar: true,
};



// হেল্পার ১: প্রজেক্টের Workspace মেম্বারশিপ ও রোল যাচাই
const verifyProjectAccess = async (
	projectId: string,
	userId: string,
	requiredRoles: WorkspaceRole[] = [],
) => {
	const project = await prisma.project.findUnique({
		where: { id: projectId },
	});

	if (!project) {
		throw new AppError(httpStatus.NOT_FOUND, "Project not found.");
	}

	const membership = await prisma.workspaceMember.findUnique({
		where: {
			workspaceId_userId: {
				workspaceId: project.workspaceId,
				userId,
			},
		},
	});

	if (!membership) {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"You do not have access to this project.",
		);
	}

	if (requiredRoles.length && !requiredRoles.includes(membership.role)) {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"You do not have permission to perform this action.",
		);
	}

	return { project, role: membership.role };
};



// হেল্পার ২: টাস্কের Workspace মেম্বারশিপ ও রোল যাচাই
const verifyTaskAccess = async (
	taskId: string,
	userId: string,
	requiredRoles: WorkspaceRole[] = [],
) => {
	const task = await prisma.task.findUnique({
		where: { id: taskId },
		include: {
			project: {
				select: { id: true, workspaceId: true, key: true, name: true },
			},
			column: {
				select: { id: true, name: true, category: true },
			},
		},
	});

	if (!task) {
		throw new AppError(httpStatus.NOT_FOUND, "Task not found.");
	}

	const membership = await prisma.workspaceMember.findUnique({
		where: {
			workspaceId_userId: {
				workspaceId: task.project.workspaceId,
				userId,
			},
		},
	});

	if (!membership) {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"You do not have access to this task.",
		);
	}

	if (requiredRoles.length && !requiredRoles.includes(membership.role)) {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"You do not have permission to perform this action.",
		);
	}

	return { task, role: membership.role };
};


// হেল্পার ৩: Assignee এই Workspace-এর মেম্বার কি না যাচাই
const verifyAssigneeInWorkspace = async (
	workspaceId: string,
	assigneeId: string,
) => {
	const member = await prisma.workspaceMember.findUnique({
		where: {
			workspaceId_userId: {
				workspaceId,
				userId: assigneeId,
			},
		},
	});

	if (!member) {
		throw new AppError(
			httpStatus.BAD_REQUEST,
			"Assignee must be a member of this workspace.",
		);
	}
};



// ১. নতুন টাস্ক তৈরি (Atomic Issue Key + Activity Log)
const createTask = async (
	projectId: string,
	reporterId: string,
	payload: ICreateTaskPayload,
) => {
	const { project } = await verifyProjectAccess(projectId, reporterId, [
		WorkspaceRole.ADMIN,
		WorkspaceRole.MEMBER,
	]);

	if (payload.assigneeId) {
		await verifyAssigneeInWorkspace(project.workspaceId, payload.assigneeId);
	}

	// টার্গেট কলাম বের করা (না দিলে প্রজেক্টের ১ম কলাম নেবে)
	const targetColumn = payload.columnId
		? await prisma.workflowColumn.findFirst({
				where: { id: payload.columnId, projectId },
			})
		: await prisma.workflowColumn.findFirst({
				where: { projectId },
				orderBy: { position: "asc" },
			});

	if (!targetColumn) {
		throw new AppError(
			httpStatus.NOT_FOUND,
			"Workflow column not found in this project.",
		);
	}

	const task = await prisma.$transaction(async (tx) => {
		const updatedProject = await tx.project.update({
			where: { id: projectId },
			data: { issueSeq: { increment: 1 } },
			select: { key: true, issueSeq: true },
		});

		const taskKey = `${updatedProject.key}-${updatedProject.issueSeq}`;

		const maxPos = await tx.task.aggregate({
			where: { columnId: targetColumn.id },
			_max: { position: true },
		});
		const nextPosition = (maxPos._max.position ?? -1) + 1;

		const created = await tx.task.create({
			data: {
				projectId,
				columnId: targetColumn.id,
				key: taskKey,
				title: payload.title.trim(),
				description: payload.description?.trim(),
				priority: payload.priority,
				position: nextPosition,
				dueDate: payload.dueDate ? new Date(payload.dueDate) : null,
				completedAt:
					targetColumn.category === ColumnCategory.DONE ? new Date() : null,
				reporterId,
				assigneeId: payload.assigneeId ?? null,
			},
			include: {
				column: true,
				reporter: { select: userSelect },
				assignee: { select: userSelect },
			},
		});

		await tx.activityLog.create({
			data: {
				taskId: created.id,
				actorId: reporterId,
				action: "TASK_CREATED",
				metadata: {
					key: created.key,
					column: targetColumn.name,
				},
			},
		});

		return created;
	});

	return task;
};


// ২. প্রজেক্টের সব টাস্ক দেখা (Search, Filter, Overdue & Pagination সহ)
const getProjectTasks = async (
	projectId: string,
	userId: string,
	query: ITaskQuery,
) => {
	await verifyProjectAccess(projectId, userId);

	const page = query.page ? Math.max(1, Number(query.page)) : 1;
	const limit = query.limit ? Math.min(100, Math.max(1, Number(query.limit))) : 20;
	const skip = (page - 1) * limit;
	const sortBy = query.sortBy || "position";
	const sortOrder = query.sortOrder === "desc" ? "desc" : "asc";

	const andConditions: Prisma.TaskWhereInput[] = [{ projectId }];

	if (query.searchTerm) {
		andConditions.push({
			OR: [
				{
					title: {
						contains: query.searchTerm,
						mode: "insensitive",
					},
				},
				{
					key: {
						contains: query.searchTerm,
						mode: "insensitive",
					},
				},
			],
		});
	}

	if (query.columnId) {
		andConditions.push({ columnId: query.columnId });
	}

	if (query.priority) {
		andConditions.push({ priority: query.priority });
	}

	if (query.assigneeId) {
		andConditions.push({ assigneeId: query.assigneeId });
	}

	if (query.overdue === "true") {
		andConditions.push({
			dueDate: { lt: new Date() },
			column: {
				category: { not: ColumnCategory.DONE },
			},
		});
	}

	const whereConditions: Prisma.TaskWhereInput = { AND: andConditions };

	const allowedSortFields = new Set([
		"position",
		"createdAt",
		"dueDate",
		"priority",
	]);
	const safeSortBy = allowedSortFields.has(sortBy) ? sortBy : "position";

	const [tasks, total] = await Promise.all([
		prisma.task.findMany({
			where: whereConditions,
			include: {
				column: {
					select: { id: true, name: true, category: true, color: true },
				},
				reporter: { select: userSelect },
				assignee: { select: userSelect },
			},
			orderBy: { [safeSortBy]: sortOrder },
			skip,
			take: limit,
		}),
		prisma.task.count({ where: whereConditions }),
	]);

	return {
		tasks,
		meta: {
			page,
			limit,
			total,
		},
	};
};



// ৩. নির্দিষ্ট টাস্কের বিস্তারিত + Activity Timeline
const getTaskById = async (taskId: string, userId: string) => {
	await verifyTaskAccess(taskId, userId);

	const task = await prisma.task.findUnique({
		where: { id: taskId },
		include: {
			project: {
				select: { id: true, name: true, key: true, workspaceId: true },
			},
			column: true,
			reporter: { select: userSelect },
			assignee: { select: userSelect },
			activities: {
				include: {
					actor: { select: userSelect },
				},
				orderBy: { createdAt: "desc" },
			},
		},
	});

	return task;
};

// ৪. টাস্ক আপডেট + অটোমেটিক Activity Log
const updateTask = async (
	taskId: string,
	userId: string,
	payload: IUpdateTaskPayload,
) => {
	const { task } = await verifyTaskAccess(taskId, userId, [
		WorkspaceRole.ADMIN,
		WorkspaceRole.MEMBER,
	]);

	if (payload.assigneeId) {
		await verifyAssigneeInWorkspace(
			task.project.workspaceId,
			payload.assigneeId,
		);
	}

	const newDueDate =
		payload.dueDate !== undefined
			? payload.dueDate
				? new Date(payload.dueDate)
				: null
			: undefined;

	const activityLogs: Array<{
		taskId: string;
		actorId: string;
		action: string;
		metadata: Prisma.InputJsonValue;
	}> = [];

	if (payload.priority !== undefined && payload.priority !== task.priority) {
		activityLogs.push({
			taskId,
			actorId: userId,
			action: "PRIORITY_CHANGED",
			metadata: { from: task.priority, to: payload.priority },
		});
	}

	if (
		payload.assigneeId !== undefined &&
		payload.assigneeId !== task.assigneeId
	) {
		activityLogs.push({
			taskId,
			actorId: userId,
			action: "ASSIGNEE_CHANGED",
			metadata: { from: task.assigneeId, to: payload.assigneeId },
		});
	}

	if (newDueDate !== undefined) {
		const prevIso = task.dueDate ? task.dueDate.toISOString() : null;
		const nextIso = newDueDate ? newDueDate.toISOString() : null;
		if (prevIso !== nextIso) {
			activityLogs.push({
				taskId,
				actorId: userId,
				action: "DUE_DATE_CHANGED",
				metadata: { from: prevIso, to: nextIso },
			});
		}
	}

	if (
		(payload.title !== undefined && payload.title.trim() !== task.title) ||
		payload.description !== undefined
	) {
		activityLogs.push({
			taskId,
			actorId: userId,
			action: "TASK_UPDATED",
			metadata: { title: payload.title?.trim() ?? task.title },
		});
	}

	const updated = await prisma.$transaction(async (tx) => {
		const res = await tx.task.update({
			where: { id: taskId },
			data: {
				...(payload.title !== undefined && { title: payload.title.trim() }),
				...(payload.description !== undefined && {
					description: payload.description ? payload.description.trim() : null,
				}),
				...(payload.priority !== undefined && { priority: payload.priority }),
				...(payload.assigneeId !== undefined && {
					assigneeId: payload.assigneeId,
				}),
				...(newDueDate !== undefined && { dueDate: newDueDate }),
			},
			include: {
				column: true,
				reporter: { select: userSelect },
				assignee: { select: userSelect },
			},
		});

		if (activityLogs.length > 0) {
			await tx.activityLog.createMany({ data: activityLogs });
		}

		return res;
	});

	return updated;
};

// ৫. Kanban বোর্ড Drag & Drop মুভ (Column + Position + completedAt + ActivityLog)
const moveTask = async (
	taskId: string,
	userId: string,
	payload: IMoveTaskPayload,
) => {
	const { task } = await verifyTaskAccess(taskId, userId, [
		WorkspaceRole.ADMIN,
		WorkspaceRole.MEMBER,
	]);

	const targetColumn = await prisma.workflowColumn.findFirst({
		where: {
			id: payload.targetColumnId,
			projectId: task.projectId,
		},
	});

	if (!targetColumn) {
		throw new AppError(
			httpStatus.NOT_FOUND,
			"Target workflow column not found in this project.",
		);
	}

	const updated = await prisma.$transaction(async (tx) => {
		const siblings = await tx.task.findMany({
			where: {
				columnId: targetColumn.id,
				id: { not: taskId },
			},
			orderBy: { position: "asc" },
			select: { id: true },
		});

		const clampedPos = Math.max(
			0,
			Math.min(payload.position, siblings.length),
		);

		const orderedIds = siblings.map((s) => s.id);
		orderedIds.splice(clampedPos, 0, taskId);

		// টার্গেট কলামের সব টাস্কের position সাজানো
		for (let idx = 0; idx < orderedIds.length; idx++) {
			const id = orderedIds[idx];
			if (id === taskId) {
				let nextCompletedAt = task.completedAt;
				if (
					targetColumn.category === ColumnCategory.DONE &&
					task.column.category !== ColumnCategory.DONE
				) {
					nextCompletedAt = new Date();
				} else if (
					targetColumn.category !== ColumnCategory.DONE &&
					task.column.category === ColumnCategory.DONE
				) {
					nextCompletedAt = null;
				}

				await tx.task.update({
					where: { id: taskId },
					data: {
						columnId: targetColumn.id,
						position: idx,
						completedAt: nextCompletedAt,
					},
				});
			} else {
				await tx.task.update({
					where: { id },
					data: { position: idx },
				});
			}
		}

		if (targetColumn.id !== task.columnId) {
			await tx.activityLog.create({
				data: {
					taskId,
					actorId: userId,
					action: "COLUMN_CHANGED",
					metadata: {
						from: task.column.name,
						to: targetColumn.name,
					},
				},
			});
		}

		return tx.task.findUnique({
			where: { id: taskId },
			include: {
				column: true,
				reporter: { select: userSelect },
				assignee: { select: userSelect },
			},
		});
	});

	return updated;
};

// ৬. টাস্ক ডিলিট (ADMIN যেকোনো টাস্ক, MEMBER শুধু নিজের তৈরি টাস্ক)
const deleteTask = async (taskId: string, userId: string) => {
	const { task, role } = await verifyTaskAccess(taskId, userId, [
		WorkspaceRole.ADMIN,
		WorkspaceRole.MEMBER,
	]);

	if (role === WorkspaceRole.MEMBER && task.reporterId !== userId) {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"Members can only delete tasks they created.",
		);
	}

	await prisma.task.delete({
		where: { id: taskId },
	});

	return { message: "Task deleted successfully." };
};

// ৭. টাস্কের Activity Log দেখা
const getTaskActivities = async (taskId: string, userId: string) => {
	await verifyTaskAccess(taskId, userId);

	const activities = await prisma.activityLog.findMany({
		where: { taskId },
		include: {
			actor: { select: userSelect },
		},
		orderBy: { createdAt: "desc" },
	});

	return activities;
};


////////*****////////

const escapeCsvValue = (value: string | null | undefined): string => {
	if (!value) return "";
	const str = String(value);
	if (str.includes(",") || str.includes('"') || str.includes("\n")) {
		return `"${str.replace(/"/g, '""')}"`;
	}
	return str;
};

// ৮. প্রজেক্টের সব টাস্ক CSV হিসেবে এক্সপোর্ট করা
const exportProjectTasksCsv = async (projectId: string, userId: string) => {
	const { project } = await verifyProjectAccess(projectId, userId);

	const tasks = await prisma.task.findMany({
		where: { projectId },
		include: {
			column: { select: { name: true, category: true } },
			assignee: { select: { name: true, email: true } },
			reporter: { select: { name: true } },
		},
		orderBy: { createdAt: "asc" },
	});

	const headers = [
		"Key",
		"Title",
		"Status Column",
		"Category",
		"Priority",
		"Assignee",
		"Reporter",
		"Due Date",
		"Completed At",
		"Created At",
	];

	const rows = tasks.map((t) =>
		[
			t.key,
			t.title,
			t.column.name,
			t.column.category,
			t.priority,
			t.assignee ? `${t.assignee.name} (${t.assignee.email})` : "Unassigned",
			t.reporter.name,
			t.dueDate ? t.dueDate.toISOString().slice(0, 10) : "",
			t.completedAt ? t.completedAt.toISOString().slice(0, 10) : "",
			t.createdAt.toISOString().slice(0, 10),
		]
			.map(escapeCsvValue)
			.join(","),
	);

	const csvContent = [headers.join(","), ...rows].join("\n");

	return {
		fileName: `${project.key}-tasks.csv`,
		csvContent,
	};
};

export const taskService = {
	createTask,
	getProjectTasks,
	getTaskById,
	updateTask,
	moveTask,
	deleteTask,
	getTaskActivities,
	exportProjectTasksCsv 
};