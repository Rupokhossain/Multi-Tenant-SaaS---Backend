import { OrgRole, WorkspaceRole } from "../../../generated/prisma/enums";

export interface ICreateInvitePayload {
	email: string;
	orgRole?: OrgRole;
	workspaceId?: string;
	workspaceRole?: WorkspaceRole;
}