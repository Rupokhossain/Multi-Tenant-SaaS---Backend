import { z } from "zod";
import { TaskPriority } from "../../../generated/prisma/enums";

const validDateString = z
	.string()
	.refine((val) => !Number.isNaN(Date.parse(val)), {
		message: "Invalid date format for dueDate",
	});

const createTaskSchema = z.object({
	body: z.object({
		title: z
			.string()
			.min(2, "Task title must be at least 2 characters")
			.max(150, "Task title cannot exceed 150 characters"),
		description: z.string().max(5000, "Description is too long").optional(),
		columnId: z.string().uuid("Invalid columnId").optional(),
		priority: z.enum(TaskPriority).optional(),
		assigneeId: z.string().uuid("Invalid assigneeId").optional(),
		dueDate: validDateString.optional(),
	}),
});

const updateTaskSchema = z.object({
	body: z.object({
		title: z
			.string()
			.min(2, "Task title must be at least 2 characters")
			.max(150, "Task title cannot exceed 150 characters")
			.optional(),
		description: z
			.string()
			.max(5000, "Description is too long")
			.nullable()
			.optional(),
		priority: z.enum(TaskPriority).optional(),
		assigneeId: z.string().uuid("Invalid assigneeId").nullable().optional(),
		dueDate: validDateString.nullable().optional(),
	}),
});

const moveTaskSchema = z.object({
	body: z.object({
		targetColumnId: z.string().uuid("Valid targetColumnId is required"),
		position: z.number().int().min(0, "Position must be 0 or greater"),
	}),
});

export const taskValidation = {
	createTaskSchema,
	updateTaskSchema,
	moveTaskSchema,
};