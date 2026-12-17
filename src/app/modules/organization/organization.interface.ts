import { OrgRole } from "../../../generated/prisma/enums";

export interface ICreateOrganizationPayload {
	name: string;
	slug?: string;
	logoUrl?: string;
}


export interface IUpdateOrganizationPayload {
	name?: string;
	logoUrl?: string | null;
}


export interface IUpdateOrgMemberRolePayload {
	role: OrgRole;
}