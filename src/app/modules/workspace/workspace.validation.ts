import { z } from "zod";
import { WorkspaceRole } from "../../../generated/prisma/enums";

const createWorkspaceSchema = z.object({
	body: z.object({
		name: z
			.string()
			.min(2, "Workspace name must be at least 2 characters")
			.max(80, "Workspace name cannot exceed 80 characters"),
		slug: z
			.string()
			.min(2, "Slug must be at least 2 characters")
			.max(60, "Slug cannot exceed 60 characters")
			.regex(
				/^[a-z0-9-]+$/,
				"Slug can only contain lowercase letters, numbers, and hyphens",
			)
			.optional(),
		description: z.string().max(300, "Description is too long").optional(),
	}),
});

const updateWorkspaceSchema = z.object({
	body: z.object({
		name: z
			.string()
			.min(2, "Workspace name must be at least 2 characters")
			.max(80, "Workspace name cannot exceed 80 characters")
			.optional(),
		description: z
			.string()
			.max(300, "Description is too long")
			.nullable()
			.optional(),
	}),
});

const addWorkspaceMemberSchema = z.object({
	body: z.object({
		userId: z.string().uuid("Valid userId is required"),
		role: z.enum(WorkspaceRole).optional(),
	}),
});

const updateWorkspaceMemberRoleSchema = z.object({
	body: z.object({
		role: z.enum(WorkspaceRole),
	}),
});

export const workspaceValidation = {
	createWorkspaceSchema,
	updateWorkspaceSchema,
	addWorkspaceMemberSchema,
	updateWorkspaceMemberRoleSchema,
};