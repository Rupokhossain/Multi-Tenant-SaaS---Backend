import { Router } from "express";
import { auth } from "../../middlewares/checkAuth";
import { UserRole } from "../../../generated/prisma/enums";
import { notificationController } from "./notification.controller";


const router = Router();

router.use(auth(UserRole.USER, UserRole.SUPER_ADMIN));

router.get("/", notificationController.getMyNotifications);

// /:notificationId/read-এর আগে রাখতে হবে, নাহলে "read-all"-কে ID ভাববে
router.patch("/read-all", notificationController.markAllAsRead);

router.patch("/:notificationId/read", notificationController.markAsRead);

export const notificationRoutes = router;