import { ColumnCategory } from "../../../generated/prisma/enums";

export interface ICreateProjectPayload {
	name: string;
	key: string;
	description?: string;
}

export interface IUpdateProjectPayload {
	name?: string;
	description?: string | null;
	isArchived?: boolean;
}

export interface ICreateColumnPayload {
	name: string;
	category?: ColumnCategory;
	color?: string;
}

export interface IUpdateColumnPayload {
	name?: string;
	category?: ColumnCategory;
	color?: string;
}

export interface IReorderColumnsPayload {
	columnIds: string[];
}