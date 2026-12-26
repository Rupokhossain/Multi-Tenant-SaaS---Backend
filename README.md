# SprintDesk — Multi-Tenant SaaS Project & Workflow Management Backend

A production-grade, multi-tenant SaaS backend API built with **Node.js, Express 5, TypeScript, Prisma ORM 7, PostgreSQL, and Redis**. Organizations can register, invite members, manage isolated team workspaces, configure custom project workflow boards, track tasks with deadlines and file attachments, and monitor team productivity analytics.

---

## Architecture & Multi-Tenancy Model

```text
Organization (Top-level Tenant)
 └── Workspace (Isolated Team Space)
      └── Project Board (Custom Key e.g. SPR, Atomic issueSeq)
           └── WorkflowColumn (Configurable Columns: TODO / IN_PROGRESS / DONE)
                └── Task (SPR-1, SPR-2...)
                     ├── TaskComment
                     ├── TaskAttachment (Cloudinary)
                     └── ActivityLog (Automated Audit Trail)
```

---

## Key Features

- **Authentication & Verification:** Registration with 6-digit Redis Email OTP (10-min TTL + 60s resend cooldown), email-verified login guard, JWT Access + Refresh Token rotation (`httpOnly` cookies + DB-backed revocation), forgot/reset password, and Google OAuth support.
- **Multi-Tenant Organization Management:** Atomic organization creation (`$transaction` assigns `ORG_OWNER`), unique slug generation, member role updates, and last-owner protection.
- **Role-Based Team Invitations:** Secure 7-day token-based invites with branded EJS email templates (`org-invite.ejs`), email-match validation, and atomic acceptance into organization/workspace.
- **Isolated Workspaces & RBAC:** Strict tenant isolation via `checkOrgRole` and `checkWorkspaceRole` middlewares (`ORG_OWNER`, `ORG_ADMIN`, `ORG_MEMBER` & `ADMIN`, `MEMBER`, `VIEWER`).
- **Project Boards & Configurable Workflows:** Auto-seeded default workflow columns (`To Do`, `In Progress`, `In Review`, `Done`), plus custom column creation, editing, and transactional reordering.
- **Task Engine & Kanban Move:** Atomic sequential task keys (`SPR-1`, `SPR-2`), workspace-validated assignees, priority & deadline tracking, search/filter/pagination, overdue filtering, and Kanban drag-and-drop `/move` with automatic `completedAt` tracking.
- **Collaboration & Audit Trail:** Threaded task comments, Cloudinary file attachments (Multer memory storage, 5 MB limit, MIME validation), automated `ActivityLog` entries, and in-app notifications.
- **Team Productivity Analytics & Export:** Workspace and project KPIs, priority & workflow column breakdowns, member workload & completion rates, 7-day completion throughput, and CSV task export.

---

## Tech Stack

- **Runtime & Framework:** Node.js, Express 5, TypeScript
- **Database & ORM:** PostgreSQL (Neon), Prisma ORM 7 (`@prisma/adapter-pg`)
- **Cache & OTP:** Redis (`node-redis`)
- **Validation & Security:** Zod, `bcryptjs`, `jsonwebtoken`, `cors`, `cookie-parser`
- **Email & File Storage:** Nodemailer (EJS templates), Multer + Cloudinary
- **Tooling:** Biome (lint & format), `tsx`

---

## Project Structure

```text
├── prisma/
│   ├── migrations/
│   └── schema/              # Multi-file Prisma schema (one model per file)
├── src/
│   ├── app/
│   │   ├── config/          # Environment configuration
│   │   ├── lib/             # Prisma, Redis, Nodemailer, Cloudinary clients
│   │   ├── middlewares/     # checkAuth, checkOrgRole, checkWorkspaceRole, upload, error handlers
│   │   ├── modules/         # auth, organization, invite, workspace, project, task, comment, attachment, notification, analytics
│   │   ├── routes/          # Central API v1 router
│   │   ├── templates/       # EJS email templates
│   │   └── utils/           # AppError, catchAsync, jwt, sendResponse, seed.ts
│   ├── app.ts
│   └── server.ts
├── .env.example
├── biome.json
├── package.json
├── prisma.config.ts
└── tsconfig.json
```

---

## Getting Started

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/Rupokhossain/Multi-Tenant-SaaS---Backend.git
cd Multi-Tenant-SaaS---Backend
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your credentials:
```bash
cp .env.example .env
```
Required variables include `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `REDIS_URL`, `SMTP_USER`/`SMTP_PASSWORD`, and `CLOUDINARY_*` keys.

### 3. Generate Prisma Client, Migrate & Seed Demo Data
```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```
**Demo Credentials (seeded):**
- Email: `admin@sprintdesk.app`
- Password: `Password123!`

### 4. Run the Server
```bash
# Development
npm run dev

# Production Build & Start
npm run build
npm start
```

---

## API Endpoints Overview (`/api/v1`)

| Module | Endpoints |
| :--- | :--- |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/verify-email`, `POST /auth/resend-otp`, `POST /auth/refresh-token`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/google-login`, `POST /auth/forgot-password`, `POST /auth/reset-password` |
| **Organizations** | `POST /orgs`, `GET /orgs`, `GET /orgs/:orgId`, `PATCH /orgs/:orgId`, `DELETE /orgs/:orgId`, `GET /orgs/:orgId/members`, `PATCH /orgs/:orgId/members/:userId/role`, `DELETE /orgs/:orgId/members/:userId` |
| **Invites** | `POST /orgs/:orgId/invites`, `GET /orgs/:orgId/invites`, `DELETE /orgs/:orgId/invites/:inviteId`, `GET /invites/:token`, `POST /invites/:token/accept` |
| **Workspaces** | `POST /orgs/:orgId/workspaces`, `GET /orgs/:orgId/workspaces`, `GET /workspaces/:workspaceId`, `PATCH /workspaces/:workspaceId`, `DELETE /workspaces/:workspaceId`, `GET /workspaces/:workspaceId/members`, `POST /workspaces/:workspaceId/members`, `PATCH /workspaces/:workspaceId/members/:userId/role`, `DELETE /workspaces/:workspaceId/members/:userId` |
| **Projects & Workflows** | `POST /workspaces/:workspaceId/projects`, `GET /workspaces/:workspaceId/projects`, `GET /projects/:projectId`, `PATCH /projects/:projectId`, `DELETE /projects/:projectId`, `POST /projects/:projectId/columns`, `PATCH /projects/:projectId/columns/reorder`, `PATCH /projects/:projectId/columns/:columnId`, `DELETE /projects/:projectId/columns/:columnId` |
| **Tasks & Export** | `POST /projects/:projectId/tasks`, `GET /projects/:projectId/tasks`, `GET /projects/:projectId/tasks/export`, `GET /tasks/:taskId`, `PATCH /tasks/:taskId`, `PATCH /tasks/:taskId/move`, `DELETE /tasks/:taskId`, `GET /tasks/:taskId/activities` |
| **Comments** | `POST /tasks/:taskId/comments`, `GET /tasks/:taskId/comments`, `PATCH /comments/:commentId`, `DELETE /comments/:commentId` |
| **Attachments** | `POST /tasks/:taskId/attachments`, `GET /tasks/:taskId/attachments`, `DELETE /attachments/:attachmentId` |
| **Notifications** | `GET /notifications`, `PATCH /notifications/read-all`, `PATCH /notifications/:notificationId/read` |
| **Analytics** | `GET /workspaces/:workspaceId/analytics`, `GET /projects/:projectId/analytics` |
