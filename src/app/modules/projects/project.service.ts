import httpStatus from "http-status";
import { ColumnCategory, WorkspaceRole } from "../../../generated/prisma/enums";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";
import {
  ICreateColumnPayload,
  ICreateProjectPayload,
  IReorderColumnsPayload,
  IUpdateColumnPayload,
  IUpdateProjectPayload,
} from "./project.interface";

const DEFAULT_WORKFLOW_COLUMNS = [
  {
    name: "To Do",
    category: ColumnCategory.TODO,
    color: "#64748b",
    position: 0,
  },
  {
    name: "In Progress",
    category: ColumnCategory.IN_PROGRESS,
    color: "#3b82f6",
    position: 1,
  },
  {
    name: "In Review",
    category: ColumnCategory.IN_PROGRESS,
    color: "#f59e0b",
    position: 2,
  },
  {
    name: "Done",
    category: ColumnCategory.DONE,
    color: "#10b981",
    position: 3,
  },
];

// হেল্পার: প্রজেক্টের Workspace মেম্বারশিপ ও রোল যাচাই (Tenant Isolation)
const verifyProjectAccess = async (
  projectId: string,
  userId: string,
  requiredRoles: WorkspaceRole[] = [],
) => {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
  });

  if (!project) {
    throw new AppError(httpStatus.NOT_FOUND, "Project not found.");
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: project.workspaceId,
        userId,
      },
    },
  });

  if (!membership) {
    throw new AppError(
      httpStatus.FORBIDDEN,
      "You do not have access to this project.",
    );
  }

  if (requiredRoles.length && !requiredRoles.includes(membership.role)) {
    throw new AppError(
      httpStatus.FORBIDDEN,
      "You do not have permission to manage this project.",
    );
  }

  return { project, role: membership.role };
};

// ১. প্রজেক্ট তৈরি + অটোমেটিক ৪টি ডিফল্ট Workflow কলাম তৈরি
const createProject = async (
  workspaceId: string,
  payload: ICreateProjectPayload,
) => {
  const key = payload.key.trim().toUpperCase();

  const existingKey = await prisma.project.findUnique({
    where: {
      workspaceId_key: {
        workspaceId,
        key,
      },
    },
  });

  if (existingKey) {
    throw new AppError(
      httpStatus.CONFLICT,
      `Project key "${key}" already exists in this workspace.`,
    );
  }

  const project = await prisma.$transaction(async (tx) => {
    const created = await tx.project.create({
      data: {
        workspaceId,
        name: payload.name.trim(),
        key,
        description: payload.description?.trim(),
      },
    });

    await tx.workflowColumn.createMany({
      data: DEFAULT_WORKFLOW_COLUMNS.map((col) => ({
        projectId: created.id,
        name: col.name,
        category: col.category,
        color: col.color,
        position: col.position,
      })),
    });

    return tx.project.findUnique({
      where: { id: created.id },
      include: {
        columns: {
          orderBy: { position: "asc" },
        },
      },
    });
  });

  return project;
};

// ২. Workspace-এর সব প্রজেক্ট দেখা
const getWorkspaceProjects = async (
  workspaceId: string,
  includeArchived: boolean,
) => {
  const projects = await prisma.project.findMany({
    where: {
      workspaceId,
      ...(includeArchived ? {} : { isArchived: false }),
    },
    include: {
      columns: {
        orderBy: { position: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return projects;
};

// ৩. নির্দিষ্ট প্রজেক্ট ও তার কলামগুলো দেখা
const getProjectById = async (projectId: string, userId: string) => {
  await verifyProjectAccess(projectId, userId);

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      workspace: {
        select: { id: true, name: true, slug: true, organizationId: true },
      },
      columns: {
        orderBy: { position: "asc" },
      },
    },
  });

  return project;
};

// ৪. প্রজেক্ট আপডেট / আর্কাইভ করা (শুধু Workspace ADMIN)
const updateProject = async (
  projectId: string,
  userId: string,
  payload: IUpdateProjectPayload,
) => {
  await verifyProjectAccess(projectId, userId, [WorkspaceRole.ADMIN]);

  const updated = await prisma.project.update({
    where: { id: projectId },
    data: {
      ...(payload.name !== undefined && { name: payload.name.trim() }),
      ...(payload.description !== undefined && {
        description: payload.description ? payload.description.trim() : null,
      }),
      ...(payload.isArchived !== undefined && {
        isArchived: payload.isArchived,
      }),
    },
    include: {
      columns: {
        orderBy: { position: "asc" },
      },
    },
  });

  return updated;
};

// ৫. প্রজেক্ট ডিলিট করা (শুধু Workspace ADMIN)
const deleteProject = async (projectId: string, userId: string) => {
  await verifyProjectAccess(projectId, userId, [WorkspaceRole.ADMIN]);

  await prisma.project.delete({
    where: { id: projectId },
  });

  return { message: "Project deleted successfully." };
};

// ৬. নতুন কাস্টম Workflow কলাম যোগ করা (শুধু Workspace ADMIN)
const createColumn = async (
  projectId: string,
  userId: string,
  payload: ICreateColumnPayload,
) => {
  await verifyProjectAccess(projectId, userId, [WorkspaceRole.ADMIN]);

  const name = payload.name.trim();

  const existing = await prisma.workflowColumn.findUnique({
    where: {
      projectId_name: {
        projectId,
        name,
      },
    },
  });

  if (existing) {
    throw new AppError(
      httpStatus.CONFLICT,
      `Column "${name}" already exists in this project.`,
    );
  }

  const maxPos = await prisma.workflowColumn.aggregate({
    where: { projectId },
    _max: { position: true },
  });

  const nextPosition = (maxPos._max.position ?? -1) + 1;

  const column = await prisma.workflowColumn.create({
    data: {
      projectId,
      name,
      category: payload.category ?? ColumnCategory.TODO,
      color: payload.color ?? "#64748b",
      position: nextPosition,
    },
  });

  return column;
};

// ৭. কলামের নাম, ক্যাটাগরি বা রং আপডেট (শুধু Workspace ADMIN)
const updateColumn = async (
  projectId: string,
  columnId: string,
  userId: string,
  payload: IUpdateColumnPayload,
) => {
  await verifyProjectAccess(projectId, userId, [WorkspaceRole.ADMIN]);

  const column = await prisma.workflowColumn.findFirst({
    where: { id: columnId, projectId },
  });

  if (!column) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Workflow column not found in this project.",
    );
  }

  if (payload.name && payload.name.trim() !== column.name) {
    const duplicate = await prisma.workflowColumn.findUnique({
      where: {
        projectId_name: {
          projectId,
          name: payload.name.trim(),
        },
      },
    });
    if (duplicate) {
      throw new AppError(
        httpStatus.CONFLICT,
        `Column "${payload.name.trim()}" already exists in this project.`,
      );
    }
  }

  const updated = await prisma.workflowColumn.update({
    where: { id: columnId },
    data: {
      ...(payload.name !== undefined && { name: payload.name.trim() }),
      ...(payload.category !== undefined && { category: payload.category }),
      ...(payload.color !== undefined && { color: payload.color }),
    },
  });

  return updated;
};

// ৮. কলামগুলোর অর্ডার (position) রিঅর্ডার করা (শুধু Workspace ADMIN)
const reorderColumns = async (
  projectId: string,
  userId: string,
  payload: IReorderColumnsPayload,
) => {
  await verifyProjectAccess(projectId, userId, [WorkspaceRole.ADMIN]);

  const existingColumns = await prisma.workflowColumn.findMany({
    where: { projectId },
    select: { id: true },
  });

  const existingIds = new Set(existingColumns.map((c) => c.id));
  const uniqueProvidedIds = new Set(payload.columnIds);

  if (
    existingIds.size !== uniqueProvidedIds.size ||
    payload.columnIds.length !== existingIds.size ||
    payload.columnIds.some((id) => !existingIds.has(id))
  ) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "columnIds must include all workflow columns of this project exactly once.",
    );
  }

  await prisma.$transaction(
    payload.columnIds.map((colId, index) =>
      prisma.workflowColumn.update({
        where: { id: colId },
        data: { position: index },
      }),
    ),
  );

  const reordered = await prisma.workflowColumn.findMany({
    where: { projectId },
    orderBy: { position: "asc" },
  });

  return reordered;
};

// ৯. Workflow কলাম ডিলিট করা (কমপক্ষে ১টি কলাম থাকতেই হবে)
const deleteColumn = async (
  projectId: string,
  columnId: string,
  userId: string,
) => {
  await verifyProjectAccess(projectId, userId, [WorkspaceRole.ADMIN]);
  const column = await prisma.workflowColumn.findFirst({
    where: { id: columnId, projectId },
  });
  if (!column) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Workflow column not found in this project.",
    );
  }
  const count = await prisma.workflowColumn.count({
    where: { projectId },
  });
  if (count <= 1) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "A project must have at least one workflow column.",
    );
  }
  await prisma.workflowColumn.delete({
    where: { id: columnId },
  });
  return { message: "Workflow column deleted successfully." };
};

export const projectService = {
  createProject,
  getWorkspaceProjects,
  getProjectById,
  updateProject,
  deleteProject,
  createColumn,
  updateColumn,
  reorderColumns,
  deleteColumn,
};
