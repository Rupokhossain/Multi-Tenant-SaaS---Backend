import { z } from "zod";

const registerValidationSchema = z.object({
	body: z.object({
		name: z
			.string()
			.min(1, "Name is required")
			.min(2, "Name must be at least 2 characters"),

		email: z
			.string()
			.min(1, "Email is required")
			.email("Invalid email address"),

		password: z
			.string()
			.min(1, "Password is required")
			.min(6, "Password must be at least 6 characters"),

		phone: z.string().optional(),
	}),
});

const loginValidationSchema = z.object({
	body: z.object({
		email: z
			.string()
			.min(1, "Email is required")
			.email("Invalid email address"),

		password: z.string().min(1, "Password is required"),
	}),
});

const refreshTokenValidationSchema = z.object({
	cookies: z.object({
		refreshToken: z.string().min(1, "Refresh token is required in cookies"),
	}),
});

const googleLoginValidationSchema = z.object({
	body: z.object({
		idToken: z.string().min(1, "Google ID Token is required"),
	}),
});

const verifyEmailValidationSchema = z.object({
	body: z.object({
		email: z.string().email("Invalid email address"),
		otp: z.string().length(6, "OTP must be exactly 6 digits"),
	}),
});

const forgotPasswordValidationSchema = z.object({
	body: z.object({
		email: z.string().email("Invalid email address"),
	}),
});

const resetPasswordValidationSchema = z.object({
	body: z.object({
		email: z.string().email("Invalid email address"),
		otp: z.string().length(6, "OTP must be exactly 6 digits"),
		newPassword: z
			.string()
			.min(6, "New password must be at least 6 characters"),
	}),
});

const resendOtpValidationSchema = z.object({
	body: z.object({
		email: z.string().email("Invalid email address"),
	}),
});

export const authValidation = {
	registerValidationSchema,
	loginValidationSchema,
	refreshTokenValidationSchema,
	googleLoginValidationSchema,
	verifyEmailValidationSchema,
	forgotPasswordValidationSchema,
	resetPasswordValidationSchema,
	resendOtpValidationSchema
};
