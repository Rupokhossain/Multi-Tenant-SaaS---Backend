import z from "zod";
import { OrgRole, WorkspaceRole } from "../../../generated/prisma/enums";


const createInviteSchema = z.object({
	body: z.object({
		email: z
			.string()
			.min(1, "Email is required")
			.email("Invalid email address"),
		orgRole: z.enum(OrgRole).optional(),
		workspaceId: z.string().uuid("Invalid workspace ID").optional(),
		workspaceRole: z.enum(WorkspaceRole).optional(),
	}),
});

export const inviteValidation = {
	createInviteSchema,
};