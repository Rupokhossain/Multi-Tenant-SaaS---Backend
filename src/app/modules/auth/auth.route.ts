import { Router } from "express";
import { UserRole } from "../../../generated/prisma/enums";
import { auth } from "../../middlewares/checkAuth";
import { validateRequest } from "../../middlewares/validateRequest";
import { authController } from "./auth.controller";
import { authValidation } from "./auth.validation";

const router = Router();

router.post(
	"/register",
	validateRequest(authValidation.registerValidationSchema),
	authController.register,
);

router.post(
	"/login",
	validateRequest(authValidation.loginValidationSchema),
	authController.login,
);

router.post(
	"/refresh-token",
	validateRequest(authValidation.refreshTokenValidationSchema),
	authController.refreshToken,
);

router.post("/logout", authController.logout);

router.get(
	"/me",
	auth(UserRole.USER, UserRole.SUPER_ADMIN),
	authController.getMyProfile,
);

router.post(
	"/google-login",
	validateRequest(authValidation.googleLoginValidationSchema),
	authController.googleLogin,
);

router.post(
	"/verify-email",
	validateRequest(authValidation.verifyEmailValidationSchema),
	authController.verifyEmail,
);

router.post(
	"/resend-otp",
	validateRequest(authValidation.resendOtpValidationSchema),
	authController.resendOtp,
);

router.post(
	"/forgot-password",
	validateRequest(authValidation.forgotPasswordValidationSchema),
	authController.forgotPassword,
);

router.post(
	"/reset-password",
	validateRequest(authValidation.resetPasswordValidationSchema),
	authController.resetPassword,
);

export const authRoutes = router;