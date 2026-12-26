import httpStatus from "http-status";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";
import { WorkspaceRole } from "../../../generated/prisma/enums";
import { ICreateCommentPayload, IUpdateCommentPayload } from "./comment.interface";
import { notificationService } from "../notification/notification.service";


const authorSelect = {
	id: true,
	name: true,
	email: true,
	avatar: true,
};


// হেল্পার ১: টাস্কের Workspace মেম্বারশিপ যাচাই
const verifyTaskAccess = async (
	taskId: string,
	userId: string,
	requiredRoles: WorkspaceRole[] = [],
) => {
	const task = await prisma.task.findUnique({
		where: { id: taskId },
		include: {
			project: {
				select: { id: true, workspaceId: true },
			},
		},
	});

	if (!task) {
		throw new AppError(httpStatus.NOT_FOUND, "Task not found.");
	}

	const membership = await prisma.workspaceMember.findUnique({
		where: {
			workspaceId_userId: {
				workspaceId: task.project.workspaceId,
				userId,
			},
		},
	});

	if (!membership) {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"You do not have access to this task.",
		);
	}

	if (requiredRoles.length && !requiredRoles.includes(membership.role)) {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"You do not have permission to perform this action.",
		);
	}

	return { task, role: membership.role };
};


// হেল্পার ২: কমেন্টের Workspace মেম্বারশিপ যাচাই
const verifyCommentAccess = async (commentId: string, userId: string) => {
	const comment = await prisma.taskComment.findUnique({
		where: { id: commentId },
		include: {
			task: {
				include: {
					project: {
						select: { workspaceId: true },
					},
				},
			},
		},
	});

	if (!comment) {
		throw new AppError(httpStatus.NOT_FOUND, "Comment not found.");
	}

	const membership = await prisma.workspaceMember.findUnique({
		where: {
			workspaceId_userId: {
				workspaceId: comment.task.project.workspaceId,
				userId,
			},
		},
	});

	if (!membership) {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"You do not have access to this comment.",
		);
	}

	return { comment, role: membership.role };
};



// ১. টাস্কে কমেন্ট যোগ করা + ActivityLog + Notification
const createComment = async (
	taskId: string,
	authorId: string,
	payload: ICreateCommentPayload,
) => {
	const { task } = await verifyTaskAccess(taskId, authorId, [
		WorkspaceRole.ADMIN,
		WorkspaceRole.MEMBER,
	]);

	const comment = await prisma.$transaction(async (tx) => {
		const created = await tx.taskComment.create({
			data: {
				taskId,
				authorId,
				body: payload.body.trim(),
			},
			include: {
				author: { select: authorSelect },
			},
		});

		await tx.activityLog.create({
			data: {
				taskId,
				actorId: authorId,
				action: "COMMENT_ADDED",
				metadata: {
					commentId: created.id,
				},
			},
		});

		return created;
	});

	// রিপোর্টার ও অ্যাসাইনিকে নোটিফিকেশন পাঠানো (নিজেকে বাদ দিয়ে ও ডুপ্লিকেট ছাড়া)
	const notifyUserIds = new Set<string>();
	if (task.reporterId !== authorId) notifyUserIds.add(task.reporterId);
	if (task.assigneeId && task.assigneeId !== authorId) {
		notifyUserIds.add(task.assigneeId);
	}

	await Promise.all(
		Array.from(notifyUserIds).map((recipientId) =>
			notificationService
				.createNotification({
					userId: recipientId,
					title: `New comment on ${task.key}`,
					message: `${comment.author.name} commented on "${task.title}"`,
					linkUrl: `/tasks/${task.id}`,
				})
				.catch((err) => console.warn("Notification failed:", err)),
		),
	);

	return comment;
};


// ২. একটি টাস্কের সব কমেন্ট দেখা
const getTaskComments = async (taskId: string, userId: string) => {
	await verifyTaskAccess(taskId, userId);

	const comments = await prisma.taskComment.findMany({
		where: { taskId },
		include: {
			author: { select: authorSelect },
		},
		orderBy: { createdAt: "asc" },
	});

	return comments;
};

// ৩. কমেন্ট এডিট (শুধু মূল লেখক)
const updateComment = async (
	commentId: string,
	userId: string,
	payload: IUpdateCommentPayload,
) => {
	const { comment } = await verifyCommentAccess(commentId, userId);

	if (comment.authorId !== userId) {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"You can only edit your own comments.",
		);
	}

	const updated = await prisma.taskComment.update({
		where: { id: commentId },
		data: { body: payload.body.trim() },
		include: {
			author: { select: authorSelect },
		},
	});

	return updated;
};

// ৪. কমেন্ট ডিলিট (মূল লেখক অথবা Workspace ADMIN)
const deleteComment = async (commentId: string, userId: string) => {
	const { comment, role } = await verifyCommentAccess(commentId, userId);

	if (comment.authorId !== userId && role !== WorkspaceRole.ADMIN) {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"Only the comment author or workspace admin can delete this comment.",
		);
	}

	await prisma.taskComment.delete({
		where: { id: commentId },
	});

	return { message: "Comment deleted successfully." };
};

export const commentService = {
	createComment,
	getTaskComments,
	updateComment,
	deleteComment,
};