# TeamFlow

A collaborative workspace and task management backend built with FastAPI.

## Features

- JWT-based user authentication
- Workspace creation and membership management
- Role-based access control (Admin and Member)
- Task creation and assignment
- Task status management
- In-app notifications
- Background job processing with ARQ and Redis
- Email notifications using Resend
- Webhook integration for task events
- Redis caching
- PostgreSQL database with SQLAlchemy and Alembic


## Tech Stack

- **Backend:** Python, FastAPI
- **Database:** PostgreSQL
- **ORM:** SQLAlchemy (Async)
- **Migrations:** Alembic
- **Authentication:** JWT, Argon2
- **Caching:** Redis
- **Background Jobs:** ARQ
- **Email:** Resend
- **HTTP Client:** HTTPX
- **Testing:** Pytest
- **Containerization:** Docker