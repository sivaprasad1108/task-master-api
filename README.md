# Task Master API

A RESTful backend for a team-based task tracking and management application. Built with Node.js, Express, and PostgreSQL.

---

## Tech Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** PostgreSQL
- **ORM:** Sequelize
- **Auth:** JWT (Bearer token)
- **File Uploads:** Multer (local disk)

---

## Features

- User registration, login, and profile management
- Team creation with role-based access (owner / admin / member)
- Project management scoped to teams
- Task CRUD with filtering, sorting, searching, and pagination
- Task assignment to team members
- Comments on tasks
- File attachments on tasks (upload / download / delete)
- Soft delete via `is_active` flag on users, teams, projects, and tasks
- AI-assisted task description generation and summarization (requires OpenAI API key)

---

## Getting Started

### Prerequisites

- Node.js v18+
- PostgreSQL 13+

### Installation

```bash
git clone https://github.com/sivaprasad1108/task-master-api.git
cd task-master-api
npm install
```

### Environment Setup

```bash
cp .env.example .env
```

Edit `.env` with your values:

```env
NODE_ENV=development
PORT=3000
DATABASE_URL=postgres://user:password@localhost:5432/taskmaster
JWT_SECRET=your_jwt_key
JWT_EXPIRES_IN=7d
UPLOAD_DIR=uploads
MAX_FILE_SIZE_MB=10
OPENAI_API_KEY=your_openai_api_key_here
```

### Run

```bash
# Development (auto-restart)
npm run dev

# Production
npm start
```

On first boot, Sequelize automatically creates all database tables.

### Health Check

```
GET /health
```

---

## API Reference

All endpoints are prefixed with `/api`. Protected routes require:

```
Authorization: Bearer <token>
```

All responses follow the envelope format:

```json
{ "success": true, "data": { } }
{ "success": false, "error": "message" }
```

---

### Auth

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/api/auth/register` | — | Register a new user |
| POST | `/api/auth/login` | — | Login and receive a JWT |
| POST | `/api/auth/logout` | ✓ | Logout (client discards token) |

**Register request body:**
```json
{
  "email": "user@example.com",
  "username": "siva",
  "password": "pass@123",
  "full_name": "John Doe"
}
```

**Login request body:**
```json
{
  "email": "user@example.com",
  "password": "pass@123"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "token": "<jwt>",
    "user": { "id": "...", "email": "...", "username": "..." }
  }
}
```

---

### Users

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| GET | `/api/users/me` | ✓ | Get own profile |
| PATCH | `/api/users/me` | ✓ | Update `full_name` or `avatar_url` |
| PATCH | `/api/users/me/password` | ✓ | Change password |
| GET | `/api/users/:userId` | ✓ | Get a user's public profile |

---

### Teams

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/api/teams` | ✓ | Create a team |
| GET | `/api/teams` | ✓ | List teams you belong to |
| GET | `/api/teams/:id` | member | Get team detail + members |
| PATCH | `/api/teams/:id` | owner/admin | Update team |
| DELETE | `/api/teams/:id` | owner | Soft-delete team |
| POST | `/api/teams/:id/members` | owner/admin | Add a member by `user_id` |
| GET | `/api/teams/:id/members` | member | List all team members |
| DELETE | `/api/teams/:id/members/:userId` | owner/admin | Remove a member |
| PATCH | `/api/teams/:id/members/:userId/role` | owner | Change a member's role |

**Create team body:**
```json
{ "name": "Engineering", "description": "Optional" }
```

**Add member body:**
```json
{ "user_id": "<uuid>", "role": "member" }
```

---

### Projects

All project routes are scoped to a team.

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/api/teams/:teamId/projects` | member | Create a project |
| GET | `/api/teams/:teamId/projects` | member | List projects |
| GET | `/api/teams/:teamId/projects/:projectId` | member | Get project detail |
| PATCH | `/api/teams/:teamId/projects/:projectId` | owner/admin | Update project |
| DELETE | `/api/teams/:teamId/projects/:projectId` | owner/admin | Soft-delete project |

---

### Tasks

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/api/projects/:projectId/tasks` | member | Create a task |
| GET | `/api/projects/:projectId/tasks` | member | List tasks (filterable) |
| GET | `/api/projects/:projectId/tasks/:taskId` | member | Get task detail |
| PATCH | `/api/projects/:projectId/tasks/:taskId` | member | Update task |
| DELETE | `/api/projects/:projectId/tasks/:taskId` | member | Soft-delete task |
| GET | `/api/tasks/me` | ✓ | All tasks assigned to you |

**Create task body:**
```json
{
  "title": "Fix login bug",
  "description": "Optional details",
  "due_date": "2025-05-01",
  "status": "todo",
  "priority": "high",
  "assignee_id": "<uuid>"
}
```

**List tasks query params:**

| Param | Type | Example |
|-------|------|---------|
| `status` | string (comma-separated) | `todo,in_progress` |
| `priority` | string | `high` |
| `assignee_id` | UUID | `<uuid>` |
| `search` | string | `login bug` |
| `sortBy` | string | `due_date`, `priority`, `title`, `created_at` |
| `sortOrder` | string | `asc` / `desc` |
| `page` | number | `1` |
| `limit` | number | `20` (max 100) |

**Status values:** `todo` · `in_progress` · `in_review` · `done`

**Priority values:** `low` · `medium` · `high`

---

### Comments

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/api/tasks/:taskId/comments` | member | Add a comment |
| GET | `/api/tasks/:taskId/comments` | member | List comments |
| PATCH | `/api/tasks/:taskId/comments/:commentId` | author | Edit a comment |
| DELETE | `/api/tasks/:taskId/comments/:commentId` | author/admin | Delete a comment |

---

### Attachments

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/api/tasks/:taskId/attachments` | member | Upload a file (`multipart/form-data`, field: `file`) |
| GET | `/api/tasks/:taskId/attachments` | member | List attachments |
| GET | `/api/tasks/:taskId/attachments/:attachmentId/download` | member | Download a file |
| DELETE | `/api/tasks/:taskId/attachments/:attachmentId` | uploader/admin | Delete an attachment |

**Allowed file types:** images (jpg, png, gif, webp), pdf, doc, docx, xls, xlsx, csv, zip

**Max file size:** 10 MB (configurable via `MAX_FILE_SIZE_MB`)

---

### AI-Assisted Features

Requires `OPENAI_API_KEY` to be set. Returns a `503` if the key is absent.

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/api/ai/generate-description` | ✓ | Generate a task description from a title |
| POST | `/api/ai/summarize-task` | ✓ | Summarize a task + its comments |

**Generate description body:**
```json
{ "title": "Fix login bug", "context": "Users can't log in when 2FA is enabled" }
```

**Summarize task body:**
```json
{
  "title": "Refactor auth module",
  "description": "Split into smaller services",
  "comments": ["Done the JWT part", "OAuth still pending"]
}
```

---

## Role Permissions

| Action | owner | admin | member |
|--------|:-----:|:-----:|:------:|
| Delete team | ✓ | — | — |
| Update team / manage members | ✓ | ✓ | — |
| Delete / update project | ✓ | ✓ | — |
| Create project / task / comment | ✓ | ✓ | ✓ |
| Delete own task / comment | ✓ | ✓ | ✓ |
| Delete others' tasks / comments | ✓ | ✓ | — |

---

## Project Structure

```
task-master-api/
├── server.js              # Entry point — DB sync + server listen
├── src/
│   ├── app.js             # Express app, routes, middleware
│   ├── config/
│   │   ├── database.js    # Sequelize instance
│   │   └── multer.js      # File upload config
│   ├── models/            # Sequelize models + associations
│   ├── middleware/        # auth, RBAC, validation, error handler
│   ├── controllers/       # Request handlers
│   └── routes/            # Route definitions with validation rules
└── uploads/               # Uploaded files (gitignored)
```

---

## Database Schema

| Table | Purpose |
|-------|---------|
| `users` | Accounts with auth credentials |
| `teams` | Groups of users |
| `team_members` | User ↔ Team with role |
| `projects` | Projects scoped to a team |
| `tasks` | Tasks scoped to a project |
| `comments` | Comments on tasks |
| `attachments` | Files attached to tasks |

Soft delete (`is_active = false`) is used on `users`, `teams`, `projects`, and `tasks`.
