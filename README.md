# OneFlow

Plan → Execute → Bill in One Place.

## Overview
OneFlow is a modular ERP-style project management and finance platform built with:

- Backend: Node.js + Express + Prisma (PostgreSQL)
- Frontend: React (Vite) + Tailwind CSS
- Auth: JWT (httpOnly cookies) + bcrypt
- Realtime: Native WebSocket
- Storage: Local file uploads (multer)

No Docker. No automatic seeding. Connect to your local PostgreSQL instance and start using.

## Prerequisites

- Node.js 18+
- PostgreSQL running locally (database: `oneflow` created manually)

## Environment Setup

Copy `backend/.env.example` to `backend/.env` and update secrets:

```
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/oneflow?schema=public"
JWT_ACCESS_SECRET="<random-long-string>"
JWT_REFRESH_SECRET="<random-long-string>"
FRONTEND_URL="http://localhost:5173"
PORT=4000

# Slack Integration (optional)
SLACK_BOT_TOKEN="xoxb-your-slack-bot-token"
SLACK_SIGNING_SECRET="your-slack-signing-secret"
SLACK_APP_TOKEN="xapp-your-slack-app-token"
SLACK_CHANNEL_ID="C1234567890"

# GitHub Integration (optional)
GITHUB_TOKEN="your-github-personal-access-token"
```

## Install & Migrate

Backend:
```
cd backend
npm install
npx prisma migrate dev --name init
```

Frontend:
```
cd ../frontend
npm install
```

## Run

Start backend:
```
cd backend
npm run dev
```

Start frontend:
```
cd frontend
npm run dev
```

Visit: http://localhost:5173

## Auth Flow
Signup or login. Access/refresh tokens are stored as httpOnly cookies. Refresh endpoint rotates tokens. Password reset produces a raw token (for now returned directly).

## Modules Implemented

- Users & Roles (Admin, Manager, Member, Sales)
- Projects (CRUD, members)
- Tasks (CRUD, state transitions, attachments, realtime events)
- Timesheets (log, approve/reject, analytics, realtime approval events)
- Expenses (submit, approve/reject/reimburse, attachments, realtime status)
- Financials (Sales Orders, Invoices, Purchase Orders, Vendor Bills, KPIs, lifecycle transitions)
- Audit Logging (mutating requests)
- Notifications model (for event extensibility)
- WebSocket subscriptions by userId / projectId
- **GitHub Integration** (link repositories, auto-create issues from Slack commands)
- **Slack Integration** (task assignment via `/assign` command)

## WebSocket

Path: `/ws`

Client sends subscription message:
```
{ "type": "subscribe", "userId": "<id>", "projectId": "<id>" }
```
Events published: `task_update`, `timesheet_approval`, `expense_status`, `invoice_state`, `project_progress`.

## File Uploads

Multer stores files in `backend/uploads/`. Access via `/uploads/<filename>`.

## Development Notes

- Money stored as integer cents (e.g. `amountCents`).
- No seed script included per requirement; create users/projects manually via UI or API.
- Adjust indexes or add more in `prisma/schema.prisma` as scale demands.

## Basic API Examples (cURL)

Signup:
```
curl -i -X POST http://localhost:4000/api/auth/signup -H 'Content-Type: application/json' -d '{"email":"a@b.com","password":"Password123","name":"Alice","role":"MANAGER"}'
```

Login:
```
curl -i -X POST http://localhost:4000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"a@b.com","password":"Password123"}'
```

Create Project (after login - cookies retained):
```
curl -i -X POST http://localhost:4000/api/projects -H 'Content-Type: application/json' -d '{"title":"Project X","budgetCents":500000}'
```

## Testing

The backend uses Node's built-in test runner (`node --test`) with supertest. Spec files use the `*.spec.js` pattern and are executed via:

```
cd backend
npm test
```

### Database Requirement
Tests touching the database need `DATABASE_URL` set and migrations applied. If it's missing, those specs are skipped gracefully.

Run full suite:
```
cp backend/.env.example backend/.env  # fill in secrets & DATABASE_URL
cd backend
npx prisma migrate dev
npm test
```

### Pattern
- Unique emails via timestamps prevent collisions.
- Cleanup in `test.after`/`afterAll` deletes created rows.
- Conditional skip logic:
	```js
	const hasDb = !!process.env.DATABASE_URL;
	const maybe = hasDb ? test : test.skip;
	maybe('auth: signup...', async () => { /* ... */ });
	```

### Extend Coverage Next
Add specs for:
1. Task lifecycle + websocket event emission.
2. Timesheet submit / approve / reject + summary analytics.
3. Expense submit → approve/reject → reimburse flow.
4. Financial objects (Invoice issue/pay, PO approve, VendorBill pay).
5. Role guard enforcement (403 checks).
6. WebSocket subscription filter correctness.

### Jest Note
Jest was initially included but replaced by Node's native test runner for simpler ESM + Prisma handling. You can safely remove the `jest` devDependency.

## GitHub Integration

OneFlow supports GitHub integration for automatic issue creation from Slack commands. See [GITHUB_INTEGRATION.md](./GITHUB_INTEGRATION.md) for detailed documentation.

### Quick Start

1. Set `GITHUB_TOKEN` in your `.env` file
2. Link a repository to a project via API:
   ```bash
   curl -X POST http://localhost:4000/api/github/projects/{projectId}/repo \
     -H "Authorization: Bearer YOUR_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"repo": "owner/repo", "autoCreateIssues": true}'
   ```
3. Use Slack commands to create tasks and issues:
   ```bash
   /assign @username Fix bug --add-issue --labels "bug,urgent"
   ```

### Features

- Link GitHub repositories to projects
- Auto-create GitHub issues from Slack commands
- Control issue creation with `--add-issue` and `--no-issue` flags
- Add labels, milestones, and assignees
- Error handling for missing repos, collaborators, etc.

## Next Steps / Improvements

 - Expand test coverage (Node test runner + supertest) across tasks, timesheets, expenses, financials, permissions, and websocket events.
- Implement advanced dashboards (charts, utilization, forecasting).
- Add Notification consumption endpoints and UI.
- Enhance security (rate limits per route, CSRF double-submit tokens, attachment type validation).
- Add pagination and filtering to listings.
- Refine analytics (profit %, cashflow forecast, revenue leakage detection).
- Two-way sync between GitHub issues and tasks
- GitHub webhook integration for real-time updates

## License
Proprietary / Internal Use.
