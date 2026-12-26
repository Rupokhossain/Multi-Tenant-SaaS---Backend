import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma";
import {
  ColumnCategory,
  OrgRole,
  TaskPriority,
  UserRole,
  WorkspaceRole,
} from "../../generated/prisma/enums";

async function main() {
  const existingAdmin = await prisma.user.findUnique({
    where: { email: "admin@sprintdesk.app" },
  });

  if (existingAdmin) {
    console.log("Seed data already exists. Skipping...");
    return;
  }

  const passwordHash = await bcrypt.hash("Password123!", 12);

  const admin = await prisma.user.create({
    data: {
      name: "Siam Ahmed",
      email: "admin@sprintdesk.app",
      passwordHash,
      role: UserRole.USER,
      emailVerified: true,
    },
  });

  const member = await prisma.user.create({
    data: {
      name: "Rahim Dev",
      email: "member@sprintdesk.app",
      passwordHash,
      role: UserRole.USER,
      emailVerified: true,
    },
  });

  const org = await prisma.organization.create({
    data: {
      name: "SprintDesk Demo Org",
      slug: "sprintdesk-demo",
      members: {
        create: [
          { userId: admin.id, role: OrgRole.ORG_OWNER },
          { userId: member.id, role: OrgRole.ORG_MEMBER },
        ],
      },
    },
  });

  const workspace = await prisma.workspace.create({
    data: {
      organizationId: org.id,
      name: "Product Engineering",
      slug: "engineering",
      description: "Core SaaS product team workspace",
      members: {
        create: [
          { userId: admin.id, role: WorkspaceRole.ADMIN },
          { userId: member.id, role: WorkspaceRole.MEMBER },
        ],
      },
    },
  });

  const project = await prisma.project.create({
    data: {
      workspaceId: workspace.id,
      name: "SprintDesk Platform",
      key: "SPR",
      description: "Main multi-tenant web app",
      issueSeq: 3,
    },
  });

  const todoCol = await prisma.workflowColumn.create({
    data: {
      projectId: project.id,
      name: "To Do",
      category: ColumnCategory.TODO,
      color: "#64748b",
      position: 0,
    },
  });

  const inProgressCol = await prisma.workflowColumn.create({
    data: {
      projectId: project.id,
      name: "In Progress",
      category: ColumnCategory.IN_PROGRESS,
      color: "#3b82f6",
      position: 1,
    },
  });

  const doneCol = await prisma.workflowColumn.create({
    data: {
      projectId: project.id,
      name: "Done",
      category: ColumnCategory.DONE,
      color: "#10b981",
      position: 2,
    },
  });

  await prisma.task.createMany({
    data: [
      {
        projectId: project.id,
        columnId: doneCol.id,
        key: "SPR-1",
        title: "Setup multi-tenant RBAC and JWT auth",
        priority: TaskPriority.HIGH,
        position: 0,
        completedAt: new Date(),
        reporterId: admin.id,
        assigneeId: admin.id,
      },
      {
        projectId: project.id,
        columnId: inProgressCol.id,
        key: "SPR-2",
        title: "Build Next.js Kanban board drag and drop",
        priority: TaskPriority.URGENT,
        position: 0,
        dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        reporterId: admin.id,
        assigneeId: member.id,
      },
      {
        projectId: project.id,
        columnId: todoCol.id,
        key: "SPR-3",
        title: "Add team analytics charts on dashboard",
        priority: TaskPriority.MEDIUM,
        position: 0,
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        reporterId: member.id,
        assigneeId: admin.id,
      },
    ],
  });

  console.log("Seed completed successfully!");
  console.log("Demo login -> admin@sprintdesk.app / Password123!");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
