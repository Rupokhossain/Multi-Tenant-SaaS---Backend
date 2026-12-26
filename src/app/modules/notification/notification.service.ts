import httpStatus from "http-status";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";



// অন্য মডিউল (যেমন Comment বা Task) থেকে কল করার জন্য হেল্পার
const createNotification = async (data: {
	userId: string;
	title: string;
	message: string;
	linkUrl?: string;
}) => {
	return prisma.notification.create({ data });
};


// ১. লগইন করা ইউজারের নিজের নোটিফিকেশন ও unread সংখ্যা দেখা
const getMyNotifications = async (userId: string, unreadOnly: boolean) => {
	const [notifications, unreadCount] = await Promise.all([
		prisma.notification.findMany({
			where: {
				userId,
				...(unreadOnly ? { isRead: false } : {}),
			},
			orderBy: { createdAt: "desc" },
			take: 50,
		}),
		prisma.notification.count({
			where: { userId, isRead: false },
		}),
	]);

	return {
		notifications,
		unreadCount,
	};
};


// ২. নির্দিষ্ট একটি নোটিফিকেশন Read মার্ক করা (শুধু নিজের নোটিফিকেশন)
const markAsRead = async (notificationId: string, userId: string) => {
	const notification = await prisma.notification.findFirst({
		where: { id: notificationId, userId },
	});

	if (!notification) {
		throw new AppError(httpStatus.NOT_FOUND, "Notification not found.");
	}

	const updated = await prisma.notification.update({
		where: { id: notification.id },
		data: { isRead: true },
	});

	return updated;
};


// ৩. নিজের সব unread নোটিফিকেশন একসাথে Read মার্ক করা
const markAllAsRead = async (userId: string) => {
	const result = await prisma.notification.updateMany({
		where: { userId, isRead: false },
		data: { isRead: true },
	});

	return { updatedCount: result.count };
};

export const notificationService = {
	createNotification,
	getMyNotifications,
	markAsRead,
	markAllAsRead,
};