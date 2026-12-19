# TeamFlow — Collaborative Workspace & Task Management API

TeamFlow is a backend API for managing collaborative workspaces, team members, tasks, and notifications. It supports role-based access control, background processing, email notifications, and webhook integrations.

Built with **FastAPI, PostgreSQL, SQLAlchemy, Redis, ARQ, and Docker**.

## Features

### Authentication
- User registration and login
- JWT-based authentication
- Secure password hashing

### Workspace Management
- Create and manage workspaces
- Workspace owner and member roles
- Add and remove workspace members
- Role-based authorization

### Task Management
- Create and manage workspace tasks
- Assign tasks to workspace members
- Track task status:
  - Todo
  - In Progress
  - Completed

### Notifications
- In-app notifications
- Mark notifications as read
- Background email notifications on task assignment

### Background Processing
- Redis-backed job queue
- ARQ background worker
- Asynchronous email and webhook delivery
- Webhook delivery retries

### Webhooks
- Register workspace webhooks
- Configure event subscriptions
- Activate or deactivate webhooks
- Deliver events such as `task.created` and `task.assigned`

### Caching
- Redis caching for workspace membership data
- Cache invalidation when memberships change

## Tech Stack

| Technology | Purpose |
|---|---|
| Python | Backend language |
| FastAPI | REST API framework |
| PostgreSQL | Relational database |
| SQLAlchemy | Async ORM |
| Alembic | Database migrations |
| Redis | Caching and job queue |
| ARQ | Background job processing |
| JWT | Authentication |
| Argon2 | Password hashing |
| Resend | Email delivery |
| HTTPX | Async HTTP requests |
| Docker Compose | Container orchestration |
| Pytest | Automated testing |

## Project Structure

```text
TeamFlow/
│
├── app/
│   ├── core/
│   ├── db/
│   ├── models/
│   ├── routers/
│   ├── schemas/
│   ├── services/
│   ├── worker.py
│   └── main.py
│
├── alembic/
├── tests/
├── Dockerfile
├── docker-compose.yml
├── .dockerignore
├── requirements.txt
└── README.md
```

## Getting Started

### Prerequisites

- Docker Desktop
- Git

### 1. Clone the repository

```bash
git clone https://github.com/dev-Maira/Team_Flow.git
cd Team_Flow
```

### 2. Configure environment variables

Create a `.env.docker` file in the project root.

```env
DATABASE_URL=postgresql+asyncpg://USERNAME:PASSWORD@db:5432/team
SECRET_KEY=YOUR_SECRET_KEY
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

REDIS_HOST=redis

RESEND_API_KEY=YOUR_RESEND_API_KEY

POSTGRES_DB=team
POSTGRES_USER=USERNAME
POSTGRES_PASSWORD=PASSWORD
```

Replace the placeholder values with your own credentials. Keep environment files private and never commit them.

### 3. Start the application

```bash
docker compose up -d --build
```

Docker Compose starts:
- FastAPI application
- PostgreSQL database
- Redis
- ARQ background worker

Database migrations run automatically before the API starts.

### 4. Access API documentation

Open:

http://localhost:8002/docs

## Running Tests

Create and activate your virtual environment, install dependencies, configure the test database, and run:

```bash
pytest
```

## Background Worker

The ARQ worker runs as a separate Docker Compose service:

```bash
arq app.worker.WorkerSettings
```

## Webhook Integration

TeamFlow supports workspace-level webhook subscriptions.

Example events:

- `task.created`
- `task.assigned`

Webhook deliveries are processed asynchronously through ARQ, with retry handling for failed HTTP requests.

## Future Improvements

- Pagination and advanced filtering
- More comprehensive webhook integration tests
- Deployment to a cloud hosting provider
- CI/CD pipeline

## Author

**Maira Faisal**

GitHub: https://github.com/dev-Maira

Project Repository: https://github.com/dev-Maira/Team_Flow