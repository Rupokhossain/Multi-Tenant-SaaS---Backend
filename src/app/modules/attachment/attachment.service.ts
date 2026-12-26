import httpStatus from "http-status";
import { WorkspaceRole } from "../../../generated/prisma/enums";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";
import {
  deleteFromCloudinary,
  uploadBufferToCloudinary,
} from "../../lib/cloudinary";

const uploaderSelect = {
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

// ১. টাস্কে ফাইল আপলোড করা (Cloudinary + DB + ActivityLog)
const uploadTaskAttachment = async (
  taskId: string,
  userId: string,
  file: Express.Multer.File,
) => {
  await verifyTaskAccess(taskId, userId, [
    WorkspaceRole.ADMIN,
    WorkspaceRole.MEMBER,
  ]);

  const uploaded = await uploadBufferToCloudinary(
    file.buffer,
    file.originalname,
  );

  const attachment = await prisma.$transaction(async (tx) => {
    const created = await tx.taskAttachment.create({
      data: {
        taskId,
        uploadedById: userId,
        fileName: file.originalname,
        fileUrl: uploaded.secureUrl,
        publicId: uploaded.publicId,
        mimeType: file.mimetype,
        fileSize: file.size,
      },
      include: {
        uploadedBy: { select: uploaderSelect },
      },
    });

    await tx.activityLog.create({
      data: {
        taskId,
        actorId: userId,
        action: "ATTACHMENT_ADDED",
        metadata: {
          fileName: file.originalname,
          attachmentId: created.id,
        },
      },
    });

    return created;
  });

  return attachment;
};

// ২. টাস্কের সব অ্যাটাচমেন্ট দেখা
const getTaskAttachments = async (taskId: string, userId: string) => {
  await verifyTaskAccess(taskId, userId);

  const attachments = await prisma.taskAttachment.findMany({
    where: { taskId },
    include: {
      uploadedBy: { select: uploaderSelect },
    },
    orderBy: { createdAt: "desc" },
  });

  return attachments;
};

// ৩. অ্যাটাচমেন্ট ডিলিট (আপলোডার অথবা Workspace ADMIN)
const deleteAttachment = async (attachmentId: string, userId: string) => {
  const attachment = await prisma.taskAttachment.findUnique({
    where: { id: attachmentId },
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

  if (!attachment) {
    throw new AppError(httpStatus.NOT_FOUND, "Attachment not found.");
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: attachment.task.project.workspaceId,
        userId,
      },
    },
  });

  if (!membership) {
    throw new AppError(
      httpStatus.FORBIDDEN,
      "You do not have access to this attachment.",
    );
  }

  if (
    attachment.uploadedById !== userId &&
    membership.role !== WorkspaceRole.ADMIN
  ) {
    throw new AppError(
      httpStatus.FORBIDDEN,
      "Only the uploader or workspace admin can delete this attachment.",
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.taskAttachment.delete({
      where: { id: attachmentId },
    });

    await tx.activityLog.create({
      data: {
        taskId: attachment.taskId,
        actorId: userId,
        action: "ATTACHMENT_REMOVED",
        metadata: {
          fileName: attachment.fileName,
        },
      },
    });
  });

  if (attachment.publicId) {
    await deleteFromCloudinary(attachment.publicId);
  }

  return { message: "Attachment deleted successfully." };
};

export const attachmentService = {
  uploadTaskAttachment,
  getTaskAttachments,
  deleteAttachment,
};
