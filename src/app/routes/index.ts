import { Router } from "express";
import { authRoutes } from "../modules/auth/auth.route";
import { organizationRoutes } from "../modules/organization/organization.route";
import { inviteRoutes } from "../modules/invite/invite.route";
import { workspaceRoutes } from "../modules/workspace/workspace.route";
import { projectRoutes } from "../modules/projects/project.route";
import { taskRoutes } from "../modules/task/task.routes";
import { notificationRoutes } from "../modules/notification/notification.route";
import { commentRoutes } from "../modules/comment/comment.route";
import { attachmentRoutes } from "../modules/attachment/attachment.route";

const router = Router();

const moduleRoutes = [
  {
    path: "/auth",
    route: authRoutes,
  },
  {
    path: "/orgs",
    route: organizationRoutes,
  },
  {
    path: "/invites",
    route: inviteRoutes,
  },
  {
    path: "/workspaces",
    route: workspaceRoutes,
  },
  {
    path: "/projects",
    route: projectRoutes,
  },
  {
    path: "/tasks",
    route: taskRoutes,
  },
  {
    path: "/notifications",
    route: notificationRoutes,
  },

  {
    path: "/comments",
    route: commentRoutes,
  },
  {
    path: "/attachments",
    route: attachmentRoutes,
  },
];

for (const route of moduleRoutes) {
  router.use(route.path, route.route);
}

export default router;
