import { z } from "zod";
import { OrgRole } from "../../../generated/prisma/enums";

const createOrganizationSchema = z.object({
	body: z.object({
		name: z
			.string()
			.min(2, "Organization name must be at least 2 characters")
			.max(80, "Organization name cannot exceed 80 characters"),
		slug: z
			.string()
			.min(2, "Slug must be at least 2 characters")
			.max(60, "Slug cannot exceed 60 characters")
			.regex(
				/^[a-z0-9-]+$/,
				"Slug can only contain lowercase letters, numbers, and hyphens",
			)
			.optional(),
		logoUrl: z.string().url("Invalid logo URL").optional(),
	}),
});

const updateOrganizationSchema = z.object({
	body: z.object({
		name: z
			.string()
			.min(2, "Organization name must be at least 2 characters")
			.max(80, "Organization name cannot exceed 80 characters")
			.optional(),
		logoUrl: z.string().url("Invalid logo URL").nullable().optional(),
	}),
});

const updateOrgMemberRoleSchema = z.object({
	body: z.object({
		role: z.enum(OrgRole),
	}),
});

export const organizationValidation = {
	createOrganizationSchema,
	updateOrganizationSchema,
	updateOrgMemberRoleSchema,
};