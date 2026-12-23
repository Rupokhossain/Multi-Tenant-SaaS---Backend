import type { CookieOptions, NextFunction, Request, Response } from "express";
import httpStatus from "http-status";
import config from "../../config";
import { catchAsync } from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { authService } from "./auth.service";

const refreshCookieOptions: CookieOptions = {
	secure: config.node_env === "production",
	httpOnly: true,
	sameSite: config.node_env === "production" ? "none" : "lax",
	maxAge: 7 * 24 * 60 * 60 * 1000,
};

const register = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const result = await authService.registerUser(req.body);

		sendResponse(res, {
			statusCode: httpStatus.CREATED,
			success: true,
			message:
				"User registered successfully! Please check your email for the verification OTP.",
			data: result,
		});
	},
);

const login = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const result = await authService.loginUser(req.body);

		res.cookie("refreshToken", result.refreshToken, refreshCookieOptions);

		sendResponse(res, {
			statusCode: httpStatus.OK,
			success: true,
			message: "User logged in successfully!",
			data: {
				accessToken: result.accessToken,
				user: result.user,
			},
		});
	},
);

const refreshToken = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const token = req.cookies.refreshToken;
		const result = await authService.refreshToken(token);

		res.cookie("refreshToken", result.refreshToken, refreshCookieOptions);

		sendResponse(res, {
			statusCode: httpStatus.OK,
			success: true,
			message: "New access token generated successfully!",
			data: {
				accessToken: result.accessToken,
			},
		});
	},
);

const logout = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const token = req.cookies?.refreshToken;
		await authService.logoutUser(token);

		res.clearCookie("refreshToken", {
			secure: config.node_env === "production",
			httpOnly: true,
			sameSite: config.node_env === "production" ? "none" : "lax",
		});

		sendResponse(res, {
			statusCode: httpStatus.OK,
			success: true,
			message: "User logged out successfully!",
			data: null,
		});
	},
);

const getMyProfile = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const user = req.user!;
		const result = await authService.getMyProfile(user.userId);

		sendResponse(res, {
			statusCode: httpStatus.OK,
			success: true,
			message: "User profile retrieved successfully!",
			data: result,
		});
	},
);

const googleLogin = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const { idToken } = req.body;
		const result = await authService.googleLogin(idToken);

		res.cookie("refreshToken", result.refreshToken, refreshCookieOptions);

		sendResponse(res, {
			statusCode: httpStatus.OK,
			success: true,
			message: "User logged in via Google successfully!",
			data: {
				accessToken: result.accessToken,
				user: result.user,
			},
		});
	},
);

const verifyEmail = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const result = await authService.verifyEmail(req.body);
		sendResponse(res, {
			statusCode: httpStatus.OK,
			success: true,
			message: result.message,
			data: null,
		});
	},
);

const resendOtp = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const result = await authService.resendVerificationOtp(req.body);
		sendResponse(res, {
			statusCode: httpStatus.OK,
			success: true,
			message: result.message,
			data: null,
		});
	},
);

const forgotPassword = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const result = await authService.forgotPassword(req.body);
		sendResponse(res, {
			statusCode: httpStatus.OK,
			success: true,
			message: result.message,
			data: null,
		});
	},
);

const resetPassword = catchAsync(
	async (req: Request, res: Response, _next: NextFunction) => {
		const result = await authService.resetPassword(req.body);
		sendResponse(res, {
			statusCode: httpStatus.OK,
			success: true,
			message: result.message,
			data: null,
		});
	},
);

export const authController = {
	register,
	login,
	refreshToken,
	logout,
	getMyProfile,
	googleLogin,
	verifyEmail,
	resendOtp,
	forgotPassword,
	resetPassword,
};