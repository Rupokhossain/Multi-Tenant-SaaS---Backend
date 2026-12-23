import type { UserRole } from "../../../generated/prisma/enums";

export interface IRegisterUserPayload {
	name: string;
	email: string;
	password: string;
	phone?: string;
}

export interface ILoginUserPayload {
	email: string;
	password: string;
}

export interface ILoginResponse {
	accessToken: string;
	refreshToken: string;
	user: {
		id: string;
		name: string;
		email: string;
		role: UserRole;
		phone?: string | null;
		avatar?: string | null;
	};
}

export interface IVerifyEmailPayload {
	email: string;
	otp: string;
}

export interface IForgotPasswordPayload {
	email: string;
}

export interface IResetPasswordPayload {
	email: string;
	otp: string;
	newPassword: string;
}

export interface IGoogleLoginPayload {
	idToken: string;
}

export interface IResendOtpPayload {
	email: string;
}