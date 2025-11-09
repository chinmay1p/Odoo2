# OneFlow (Team-31)

A lightweight project operations platform with tasks, projects, timesheets, expenses, finance, notifications, and integrations with Slack and GitHub.

## Features & Functionality

- **Auth & Roles**: JWT auth, roles: ADMIN, MANAGER, SALES, MEMBER
- **Projects & Tasks**: CRUD, assignment, attachments
- **Timesheets**: Log hours, approve/reject, analytics
- **Expenses**: Submit with receipts, OCR, approve/reject/reimburse
- **Financials**: Sales orders, invoices, purchase orders, vendor bills, KPIs & analytics
- **Notifications**: User notifications and read status
- **Slack Integration**:
  - Slash command `/assign` with flags for GitHub issue creation
  - Events webhook to parse `@assign username [#project] description` messages
- **GitHub Integration**: Link repo to project, auto-create issues with labels/milestones/assignees

## Architecture

- Frontend: React + Vite + Tailwind (folder: `frontend/`)
- Backend: Node.js + Express + Prisma + PostgreSQL (folder: `backend/`)
- WebSocket notifications
- Integrations: Slack (Bolt & Events API), GitHub (Octokit)

### System Diagram
```mermaid
flowchart LR
  subgraph Client
    A[React Frontend]
  end
  subgraph Server
    B[Express API]
    WS[(WebSocket)]
    DB[(PostgreSQL via Prisma)]
  end
  subgraph Integrations
    S[Slack Bot & Events]
    G[GitHub API]
  end

  A <--> B
  B <--> DB
  B <--> WS
  B <--> S
  B <--> G
```

### Slack Event to Task Flow
```mermaid
sequenceDiagram
  participant Slack as Slack
  participant API as /api/webhook/slack/events
  participant DB as Prisma

  Slack->>API: POST event (message)
  API->>API: Verify signature (HMAC + timestamp)
  API->>API: Parse "@assign user [#project] desc"
  API->>DB: Find creator, user, project (or create default)
  DB-->>API: Task created
  API->>Slack: chat.postMessage (thread confirmation)
```

### Slack Command to GitHub Issue Flow
```mermaid
sequenceDiagram
  participant Slack as Slack /assign
  participant API as /api/webhook (commands)
  participant GH as GitHub API
  participant DB as Prisma

  Slack->>API: /assign @user task --add-issue --labels --milestone
  API->>DB: Create task
  API->>GH: Create issue (owner/repo)
  GH-->>API: Issue number + URL
  API->>DB: Save issue reference on task
  API->>Slack: Success message
```

## Minimal API Overview

Base URL: `http://localhost:4000`

- **Auth** (`/api/auth`)
  - POST `/login`
  - POST `/logout`
  - POST `/refresh`
  - POST `/forgot-password`
  - POST `/reset-password`
  - POST `/change-password`

- **Users** (`/api/users`) [auth]
  - GET `/me`
  - GET `/` (ADMIN, MANAGER, SALES)
  - POST `/` (ADMIN)
  - PATCH `/:id/role` (ADMIN)

- **Projects** (`/api/projects`) [auth]
  - POST `/` (ADMIN, MANAGER)
  - GET `/`
  - GET `/:id`
  - PATCH `/:id` (ADMIN, MANAGER)
  - POST `/:id/members` (ADMIN, MANAGER)
  - DELETE `/:id/members/:userId` (ADMIN, MANAGER)

- **Tasks** (`/api/tasks`) [auth]
  - POST `/` (ADMIN, MANAGER)
  - GET `/project/:projectId`
  - PATCH `/:id`
  - POST `/:id/attachments` (multipart)

- **Timesheets** (`/api/timesheets`) [auth]
  - POST `/` (ADMIN, MANAGER, MEMBER)
  - GET `/`
  - PATCH `/:id`
  - PATCH `/:id/approve` (ADMIN, MANAGER)
  - POST `/:id/approve` (legacy) (ADMIN, MANAGER)
  - POST `/:id/reject` (legacy) (ADMIN, MANAGER)
  - GET `/analytics/summary`

- **Expenses** (`/api/expenses`) [auth]
  - POST `/` (ADMIN, MANAGER, MEMBER) multipart `receipt`
  - GET `/`
  - PATCH `/:id`
  - PATCH `/:id/approve` (ADMIN, MANAGER, SALES)
  - POST `/:id/approve` (legacy) (ADMIN, MANAGER)
  - POST `/:id/reject` (legacy) (ADMIN, MANAGER)
  - POST `/:id/reimburse` (legacy) (ADMIN, SALES)
  - POST `/ocr` (ADMIN, MANAGER, MEMBER)
  - GET `/:id/receipt`

- **Financials** (`/api/financials`) [auth]
  - Sales Orders: POST `/sales-orders`, GET `/sales-orders`, POST `/sales-orders/:id/post`, POST `/sales-orders/:id/pay`
  - Invoices: POST `/invoices`, GET `/invoices`, POST `/invoices/:id/post`, POST `/invoices/:id/pay`, GET `/invoices/:id/pdf`, POST `/invoices/generate-from-expenses`
  - Purchase Orders: POST `/purchase-orders`, GET `/purchase-orders`
  - Vendor Bills: POST `/vendor-bills`, GET `/vendor-bills`
  - KPIs & Analytics: GET `/dashboard/kpis`, `/analytics/*` (monthly-revenue, revenue-by-client, invoice-status, sales-pipeline, revenue-vs-expenses)

- **Manager** (`/api/manager`) [ADMIN, MANAGER]
  - GET `/dashboard/kpis`
  - GET `/analytics/*` (projects-by-status, tasks-by-state, tasks-by-priority, team-performance, monthly-hours, project-progress, top-projects, pending-approvals)

- **Admin** (`/api/admin`) [ADMIN]
  - GET `/dashboard/kpis`
  - GET `/analytics/*` (users-by-role, monthly-revenue, revenue-by-client, invoice-status, sales-pipeline, revenue-vs-expenses, projects-by-status, tasks-by-state, pending-approvals, recent-activity)

- **Notifications** (`/api/notifications`) [auth]
  - GET `/`
  - PATCH `/:id/read`
  - POST `/read-all`
  - DELETE `/:id`

- **Slack & Webhooks** (`/api/webhook`)
  - POST `/slack/events` — Slack Events webhook (signature verified)

- **GitHub** (`/api/github`)
  - POST `/projects/:projectId/repo` (ADMIN, MANAGER)
  - DELETE `/projects/:projectId/repo` (ADMIN, MANAGER)
  - PATCH `/projects/:projectId/repo` (ADMIN, MANAGER)
  - GET `/projects/:projectId/labels`
  - GET `/projects/:projectId/milestones`
  - PATCH `/users/:userId/github-username`
  - GET `/projects/:projectId/collaborators/:username`

- **Health**
  - GET `/api/health`

## Setup & Run (Local)

### Prerequisites
- Node.js 18+
- PostgreSQL

### Backend
1. Copy `.env.example` to `.env` (if provided) and set:
   - `DATABASE_URL` (PostgreSQL)
   - `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`
   - `FRONTEND_URL` (e.g., http://localhost:5173)
   - `PORT` (default 4000)
   - Slack: `SLACK_SIGNING_SECRET`, `SLACK_BOT_TOKEN`, (optional for Bolt) `SLACK_APP_TOKEN`, `SLACK_CHANNEL_ID`
   - GitHub: `GITHUB_TOKEN`
2. Install deps and setup DB:
   ```bash
   cd backend
   npm install
   npx prisma migrate dev
   npx prisma generate
   # optional seeds
   npm run seed:all
   ```
3. Run backend:
   ```bash
   npm run dev
   # API on http://localhost:4000
   ```

### Frontend
1. Configure API base URL in your frontend env (e.g., `VITE_API_BASE=http://localhost:4000`).
2. Install & run:
   ```bash
   cd ../frontend
   npm install
   npm run dev
   # App on http://localhost:5173
   ```

## Slack & GitHub Configuration (Summary)
- Slack Events URL: `https://<host>/api/webhook/slack/events`
  - Event Subscriptions: enable, add `message.channels` (plus others as needed)
  - Scopes: `chat:write`, `channels:history`, etc.
  - Signature: verified with `SLACK_SIGNING_SECRET`
- GitHub: Personal Access Token with `repo` + `issues`
  - Link a repo to a project via `POST /api/github/projects/:projectId/repo`

## Development Scripts
- Backend: `npm run dev`, `npm run start`, `npm run test`, `npm run prisma:migrate`
- Frontend: `npm run dev`, `npm run build`, `npm run preview`

## Testing
- Backend tests: `cd backend && npm test`
- Health check: `GET /api/health`

## Security Notes
- Store secrets in environment variables only
- Slack webhook requests are signature-verified and timestamp-checked
- GitHub token is never logged; handle least-privileged PATs

## Roadmap / Next Steps
- Two-way sync: GitHub webhooks to update tasks
- Comment syncing across Slack/GitHub/Tasks
- PR linking and richer analytics dashboards
