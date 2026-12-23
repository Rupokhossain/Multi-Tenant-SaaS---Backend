import { WorkspaceRole } from "../../../generated/prisma/enums";

export interface ICreateWorkspacePayload {
	name: string;
	slug?: string;
	description?: string;
}

export interface IUpdateWorkspacePayload {
	name?: string;
	description?: string | null;
}

export interface IAddWorkspaceMemberPayload {
	userId: string;
	role?: WorkspaceRole;
}

export interface IUpdateWorkspaceMemberRolePayload {
	role: WorkspaceRole;
}