import { z } from "zod";
import { ColumnCategory } from "../../../generated/prisma/enums";

const createProjectSchema = z.object({
	body: z.object({
		name: z
			.string()
			.min(2, "Project name must be at least 2 characters")
			.max(80, "Project name cannot exceed 80 characters"),
		key: z
			.string()
			.trim()
			.toUpperCase()
			.min(2, "Project key must be 2 to 6 characters")
			.max(6, "Project key must be 2 to 6 characters")
			.regex(
				/^[A-Z0-9]+$/,
				"Project key must contain only uppercase letters and numbers",
			),
		description: z.string().max(400, "Description is too long").optional(),
	}),
});

const updateProjectSchema = z.object({
	body: z.object({
		name: z
			.string()
			.min(2, "Project name must be at least 2 characters")
			.max(80, "Project name cannot exceed 80 characters")
			.optional(),
		description: z
			.string()
			.max(400, "Description is too long")
			.nullable()
			.optional(),
		isArchived: z.boolean().optional(),
	}),
});

const createColumnSchema = z.object({
	body: z.object({
		name: z
			.string()
			.min(1, "Column name is required")
			.max(40, "Column name cannot exceed 40 characters"),
		category: z.enum(ColumnCategory).optional(),
		color: z
			.string()
			.regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a valid hex code (e.g. #3b82f6)")
			.optional(),
	}),
});

const updateColumnSchema = z.object({
	body: z.object({
		name: z
			.string()
			.min(1, "Column name cannot be empty")
			.max(40, "Column name cannot exceed 40 characters")
			.optional(),
		category: z.enum(ColumnCategory).optional(),
		color: z
			.string()
			.regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a valid hex code (e.g. #3b82f6)")
			.optional(),
	}),
});

const reorderColumnsSchema = z.object({
	body: z.object({
		columnIds: z
			.array(z.string().uuid("Each columnId must be a valid UUID"))
			.min(1, "At least one column ID is required"),
	}),
});

export const projectValidation = {
	createProjectSchema,
	updateProjectSchema,
	createColumnSchema,
	updateColumnSchema,
	reorderColumnsSchema,
};