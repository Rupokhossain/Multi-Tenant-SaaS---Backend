import httpStatus from "http-status";
import {
	ColumnCategory,
	TaskPriority as PrismaTaskPriority,
} from "../../../generated/prisma/enums";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";

interface ITaskRow {
	id: string;
	priority: PrismaTaskPriority;
	dueDate: Date | null;
	completedAt: Date | null;
	assigneeId: string | null;
	column: { category: ColumnCategory };
}

interface IMemberRow {
	role: string;
	user: { id: string; name: string; email: string; avatar: string | null };
}

const computeTaskMetrics = (tasks: ITaskRow[], members: IMemberRow[]) => {
	const now = new Date();

	const byCategory = { TODO: 0, IN_PROGRESS: 0, DONE: 0 };
	const byPriority: Record<PrismaTaskPriority, number> = {
		LOW: 0,
		MEDIUM: 0,
		HIGH: 0,
		URGENT: 0,
	};

	// প্রতিটি মেম্বারের প্রাথমিক হিসাব ০ রাখা
	const workload: Record<
		string,
		{ assignedCount: number; completedCount: number; overdueCount: number }
	> = {};
	for (const m of members) {
		workload[m.user.id] = { assignedCount: 0, completedCount: 0, overdueCount: 0 };
	}

	// গত ৭ দিনের তারিখ তৈরি (YYYY-MM-DD)
	const dailyDone: Record<string, number> = {};
	for (let i = 6; i >= 0; i--) {
		const d = new Date(now);
		d.setUTCDate(d.getUTCDate() - i);
		dailyDone[d.toISOString().slice(0, 10)] = 0;
	}

	let overdueTasks = 0;
	let unassignedTasks = 0;

	// সব টাস্কের ওপর ১বার লুপ চালিয়ে সব হিসাব করা
	for (const task of tasks) {
		const cat = task.column.category;
		byCategory[cat] += 1;
		byPriority[task.priority] += 1;

		const isDone = cat === ColumnCategory.DONE;
		const isOverdue = !isDone && task.dueDate !== null && task.dueDate < now;

		if (isOverdue) overdueTasks += 1;

		if (isDone && task.completedAt) {
			const day = task.completedAt.toISOString().slice(0, 10);
			if (day in dailyDone) dailyDone[day] += 1;
		}

		if (!task.assigneeId) {
			unassignedTasks += 1;
		} else if (workload[task.assigneeId]) {
			workload[task.assigneeId].assignedCount += 1;
			if (isDone) workload[task.assigneeId].completedCount += 1;
			if (isOverdue) workload[task.assigneeId].overdueCount += 1;
		}
	}

	const totalTasks = tasks.length;
	const completionRate =
		totalTasks > 0 ? Math.round((byCategory.DONE / totalTasks) * 100) : 0;

	const memberWorkload = members.map((m) => {
		const s = workload[m.user.id];
		return {
			user: m.user,
			role: m.role,
			...s,
			completionRate:
				s.assignedCount > 0
					? Math.round((s.completedCount / s.assignedCount) * 100)
					: 0,
		};
	});

	const weeklyThroughput = Object.entries(dailyDone).map(([date, count]) => ({
		date,
		completedCount: count,
	}));

	return {
		summary: {
			totalTasks,
			todoTasks: byCategory.TODO,
			inProgressTasks: byCategory.IN_PROGRESS,
			completedTasks: byCategory.DONE,
			overdueTasks,
			unassignedTasks,
			completionRate,
		},
		byCategory,
		byPriority,
		memberWorkload,
		weeklyThroughput,
	};
};

// ১. পুরো Workspace-এর Team Productivity Analytics
const getWorkspaceAnalytics = async (workspaceId: string) => {
	const [totalProjects, members, tasks] = await Promise.all([
		prisma.project.count({ where: { workspaceId, isArchived: false } }),
		prisma.workspaceMember.findMany({
			where: { workspaceId },
			include: {
				user: { select: { id: true, name: true, email: true, avatar: true } },
			},
			orderBy: { joinedAt: "asc" },
		}),
		prisma.task.findMany({
			where: { project: { workspaceId, isArchived: false } },
			select: {
				id: true,
				priority: true,
				dueDate: true,
				completedAt: true,
				assigneeId: true,
				column: { select: { category: true } },
			},
		}),
	]);

	return {
		workspaceId,
		totalProjects,
		totalMembers: members.length,
		...computeTaskMetrics(tasks, members),
	};
};

// ২. নির্দিষ্ট Project-এর Analytics
const getProjectAnalytics = async (projectId: string, userId: string) => {
	const project = await prisma.project.findUnique({
		where: { id: projectId },
		select: { id: true, name: true, key: true, workspaceId: true },
	});

	if (!project) {
		throw new AppError(httpStatus.NOT_FOUND, "Project not found.");
	}

	const membership = await prisma.workspaceMember.findUnique({
		where: {
			workspaceId_userId: { workspaceId: project.workspaceId, userId },
		},
	});

	if (!membership) {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"You do not have access to this project.",
		);
	}

	const [columns, members, tasks] = await Promise.all([
		prisma.workflowColumn.findMany({
			where: { projectId },
			orderBy: { position: "asc" },
			include: { _count: { select: { tasks: true } } },
		}),
		prisma.workspaceMember.findMany({
			where: { workspaceId: project.workspaceId },
			include: {
				user: { select: { id: true, name: true, email: true, avatar: true } },
			},
			orderBy: { joinedAt: "asc" },
		}),
		prisma.task.findMany({
			where: { projectId },
			select: {
				id: true,
				priority: true,
				dueDate: true,
				completedAt: true,
				assigneeId: true,
				column: { select: { category: true } },
			},
		}),
	]);

	return {
		project,
		byColumn: columns.map((col) => ({
			id: col.id,
			name: col.name,
			category: col.category,
			color: col.color,
			taskCount: col._count.tasks,
		})),
		...computeTaskMetrics(tasks, members),
	};
};

export const analyticsService = {
	getWorkspaceAnalytics,
	getProjectAnalytics,
};