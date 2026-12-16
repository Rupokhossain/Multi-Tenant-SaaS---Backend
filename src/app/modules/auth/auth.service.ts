/** biome-ignore-all lint/suspicious/noExplicitAny: <explanation> */
import crypto from "node:crypto";
import path from "node:path";
import bcrypt from "bcryptjs";
import ejs from "ejs";
import { OAuth2Client } from "google-auth-library";
import httpStatus from "http-status";
import { UserRole } from "../../../generated/prisma/enums";
import config from "../../config";
import { transporter } from "../../lib/nodemailer";
import { prisma } from "../../lib/prisma";
import { redisClient } from "../../lib/redis";
import { AppError } from "../../utils/AppError";
import { jwtUtils } from "../../utils/jwt";
import type {
	IForgotPasswordPayload,
	ILoginResponse,
	ILoginUserPayload,
	IRegisterUserPayload,
	IResetPasswordPayload,
	IVerifyEmailPayload,
} from "./auth.interface";

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const hashToken = (token: string) =>
	crypto.createHash("sha256").update(token).digest("hex");

const issueAuthTokens = async (user: {
	id: string;
	name: string;
	email: string;
	role: UserRole;
}) => {
	const jwtPayload = {
		userId: user.id,
		name: user.name,
		email: user.email,
		role: user.role,
	};

	const accessToken = jwtUtils.createToken(
		jwtPayload,
		config.jwt_access_secret,
		config.jwt_access_expires_in as any,
	);

	const refreshToken = jwtUtils.createToken(
		jwtPayload,
		config.jwt_refresh_secret,
		config.jwt_refresh_expires_in as any,
	);

	await prisma.refreshToken.create({
		data: {
			tokenHash: hashToken(refreshToken),
			userId: user.id,
			expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
		},
	});

	return { accessToken, refreshToken };
};

const registerUser = async (payload: IRegisterUserPayload) => {
	const email = payload.email.trim().toLowerCase();

	const isUserExist = await prisma.user.findUnique({
		where: { email },
	});

	if (isUserExist) {
		throw new AppError(
			httpStatus.CONFLICT,
			"User with this email already exists!",
		);
	}

	const saltRounds = Number(config.bcrypt_salt_rounds) || 12;
	const passwordHash = await bcrypt.hash(payload.password, saltRounds);

	const newUser = await prisma.user.create({
		data: {
			name: payload.name.trim(),
			email,
			passwordHash,
			phone: payload.phone,
			role: UserRole.USER,
		},
		select: {
			id: true,
			name: true,
			email: true,
			role: true,
			phone: true,
			avatar: true,
			status: true,
			createdAt: true,
		},
	});

	return newUser;
};

const loginUser = async (
	payload: ILoginUserPayload,
): Promise<ILoginResponse> => {
	const email = payload.email.trim().toLowerCase();

	const user = await prisma.user.findUnique({
		where: { email },
	});

	if (!user) {
		throw new AppError(httpStatus.NOT_FOUND, "User not found with this email!");
	}

	if (user.status === "BLOCKED") {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"Your account has been blocked. Please contact support.",
		);
	}

	const isPasswordMatched = await bcrypt.compare(
		payload.password,
		user.passwordHash,
	);
	if (!isPasswordMatched) {
		throw new AppError(
			httpStatus.UNAUTHORIZED,
			"Invalid password credentials!",
		);
	}

	const { accessToken, refreshToken } = await issueAuthTokens(user);

	return {
		accessToken,
		refreshToken,
		user: {
			id: user.id,
			name: user.name,
			email: user.email,
			role: user.role,
			phone: user.phone,
			avatar: user.avatar,
		},
	};
};

const refreshToken = async (token: string) => {
	const verifiedToken = jwtUtils.verifyToken(token, config.jwt_refresh_secret);

	if (!verifiedToken.success) {
		throw new AppError(
			httpStatus.UNAUTHORIZED,
			"Invalid or expired refresh token!",
		);
	}

	const tokenHash = hashToken(token);
	const storedToken = await prisma.refreshToken.findUnique({
		where: { tokenHash },
		include: { user: true },
	});

	if (!storedToken || storedToken.expiresAt < new Date()) {
		if (storedToken) {
			await prisma.refreshToken.delete({ where: { id: storedToken.id } });
		}
		throw new AppError(
			httpStatus.UNAUTHORIZED,
			"Refresh token has expired or been revoked!",
		);
	}

	if (storedToken.user.status === "BLOCKED") {
		throw new AppError(httpStatus.FORBIDDEN, "User is invalid or blocked!");
	}

	// Rotate refresh token: revoke old token and issue a fresh pair
	await prisma.refreshToken.delete({ where: { id: storedToken.id } });
	const tokens = await issueAuthTokens(storedToken.user);

	return tokens;
};

const logoutUser = async (token?: string) => {
	if (!token) return;
	await prisma.refreshToken.deleteMany({
		where: { tokenHash: hashToken(token) },
	});
};

const getMyProfile = async (userId: string) => {
	const user = await prisma.user.findUnique({
		where: { id: userId },
	});

	if (!user) {
		throw new AppError(httpStatus.NOT_FOUND, "User not found!");
	}

	const { passwordHash: _passwordHash, ...userWithoutPassword } = user;
	return userWithoutPassword;
};

const verifyEmail = async (payload: IVerifyEmailPayload) => {
	if (!redisClient.isOpen) {
		throw new AppError(
			httpStatus.SERVICE_UNAVAILABLE,
			"OTP verification service is temporarily unavailable.",
		);
	}

	const email = payload.email.trim().toLowerCase();
	const key = `verify-email-otp:${email}`;
	const redisOtp = await redisClient.get(key);

	if (!redisOtp) {
		throw new AppError(
			httpStatus.BAD_REQUEST,
			"OTP has expired or is invalid!",
		);
	}
	if (redisOtp !== payload.otp) {
		throw new AppError(httpStatus.BAD_REQUEST, "OTP does not match!");
	}

	await prisma.user.update({
		where: { email },
		data: { emailVerified: true },
	});
	await redisClient.del(key);

	return { message: "Email verified successfully! You can now log in." };
};

const forgotPassword = async (payload: IForgotPasswordPayload) => {
	if (!redisClient.isOpen) {
		throw new AppError(
			httpStatus.SERVICE_UNAVAILABLE,
			"Password reset OTP service requires Redis to be connected.",
		);
	}

	const email = payload.email.trim().toLowerCase();
	const user = await prisma.user.findUnique({ where: { email } });
	if (!user) {
		throw new AppError(httpStatus.NOT_FOUND, "No user found with this email!");
	}
	if (user.status === "BLOCKED") {
		throw new AppError(httpStatus.FORBIDDEN, "Your account is blocked.");
	}

	const otp = crypto.randomInt(100000, 1000000).toString();
	const key = `forgot-password-otp:${email}`;

	if (config.node_env === "development") {
		console.log(`[DEV FORGOT OTP] ${email} : ${otp}`);
	}

	await redisClient.set(key, otp, { EX: 300 });

	try {
		const templatePath = path.join(
			process.cwd(),
			"src/app/templates/forgot-password.ejs",
		);
		const html = await ejs.renderFile(templatePath, {
			name: user.name,
			otp,
			expirationMinutes: 5,
		});
		await transporter.sendMail({
			from: config.email_sender || "no-reply@sprintdesk.app",
			to: email,
			subject: "Password Reset Request - SprintDesk",
			html,
		});
	} catch (err) {
		console.warn("Nodemailer error (ignored in dev):", err);
	}

	return { message: "Password reset OTP sent to your email!" };
};

const resetPassword = async (payload: IResetPasswordPayload) => {
	if (!redisClient.isOpen) {
		throw new AppError(
			httpStatus.SERVICE_UNAVAILABLE,
			"Password reset OTP service requires Redis to be connected.",
		);
	}

	const normalizedEmail = payload.email.trim().toLowerCase();
	const user = await prisma.user.findUnique({
		where: { email: normalizedEmail },
	});
	if (!user) {
		throw new AppError(httpStatus.NOT_FOUND, "User not found!");
	}

	const key = `forgot-password-otp:${normalizedEmail}`;
	const redisOtp = await redisClient.get(key);
	if (!redisOtp) {
		throw new AppError(httpStatus.BAD_REQUEST, "OTP has expired!");
	}
	if (redisOtp !== payload.otp) {
		throw new AppError(httpStatus.BAD_REQUEST, "OTP does not match!");
	}

	const saltRounds = Number(config.bcrypt_salt_rounds) || 12;
	const passwordHash = await bcrypt.hash(payload.newPassword, saltRounds);
	await prisma.user.update({
		where: { email: normalizedEmail },
		data: { passwordHash },
	});
	await redisClient.del(key);

	try {
		const templatePath = path.join(
			process.cwd(),
			"src/app/templates/reset-password-success.ejs",
		);
		const html = await ejs.renderFile(templatePath, { name: user.name });
		await transporter.sendMail({
			from: config.email_sender || "no-reply@sprintdesk.app",
			to: normalizedEmail,
			subject: "Password Changed Successfully - SprintDesk",
			html,
		});
	} catch (err) {
		console.warn("Nodemailer error:", err);
	}

	return { message: "Password has been reset successfully!" };
};

const googleLogin = async (idToken: string) => {
	const ticket = await googleClient.verifyIdToken({
		idToken,
		audience: process.env.GOOGLE_CLIENT_ID,
	});

	const payload = ticket.getPayload();
	if (!payload || !payload.email) {
		throw new AppError(httpStatus.UNAUTHORIZED, "Invalid Google credentials!");
	}

	const email = payload.email.trim().toLowerCase();
	const { name, picture } = payload;

	let user = await prisma.user.findUnique({
		where: { email },
	});

	if (!user) {
		const randomPassword = `${crypto.randomBytes(12).toString("hex")}Aa1@`;
		const passwordHash = await bcrypt.hash(randomPassword, 12);

		user = await prisma.user.create({
			data: {
				email,
				name: name || "Google User",
				avatar: picture || null,
				passwordHash,
				role: UserRole.USER,
				authProvider: "GOOGLE",
				emailVerified: true,
			},
		});
	}

	if (user.status === "BLOCKED") {
		throw new AppError(httpStatus.FORBIDDEN, "Your account has been blocked.");
	}

	const { accessToken, refreshToken } = await issueAuthTokens(user);

	return {
		accessToken,
		refreshToken,
		user: {
			id: user.id,
			name: user.name,
			email: user.email,
			role: user.role,
			avatar: user.avatar,
		},
	};
};

export const authService = {
	registerUser,
	loginUser,
	refreshToken,
	logoutUser,
	getMyProfile,
	googleLogin,
	verifyEmail,
	forgotPassword,
	resetPassword,
};
