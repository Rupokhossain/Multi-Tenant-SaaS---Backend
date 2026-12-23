import type { TaskPriority } from "../../../generated/prisma/enums";

export interface ICreateTaskPayload {
	title: string;
	description?: string;
	columnId?: string;
	priority?: TaskPriority;
	assigneeId?: string;
	dueDate?: string;
}

export interface IUpdateTaskPayload {
	title?: string;
	description?: string | null;
	priority?: TaskPriority;
	assigneeId?: string | null;
	dueDate?: string | null;
}

export interface IMoveTaskPayload {
	targetColumnId: string;
	position: number;
}

export interface ITaskQuery {
	searchTerm?: string;
	columnId?: string;
	priority?: TaskPriority;
	assigneeId?: string;
	overdue?: string;
	page?: string;
	limit?: string;
	sortBy?: string;
	sortOrder?: "asc" | "desc";
}