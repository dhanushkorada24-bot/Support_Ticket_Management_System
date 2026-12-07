# Support Ticket Management System

A full-stack starter project for the FSD-24 assignment.

## Stack
- Frontend: React + Vite
- Backend: FastAPI + SQLAlchemy
- Database: PostgreSQL
- Authentication: JWT bearer tokens
- Password hashing: bcrypt

## Features
- Customer and agent registration/login
- JWT-protected APIs and role checks
- Customers create tickets and view their own tickets
- Agents view assigned tickets and update status
- Agents can reassign each ticket only once
- Reassignment history is stored in PostgreSQL

> For a real deployment, restrict agent registration to an administrator or use an invitation process. This assignment starter allows role selection at registration for easy evaluation.

## 1. Requirements
Install Python 3.10+ and Node.js 20+. Install PostgreSQL and create a database named `support_db`.

## 2. Backend setup (Windows PowerShell)
```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```
Edit `backend/.env` and set your PostgreSQL username/password and a long random `SECRET_KEY`.

Example database URL:
`postgresql+psycopg://postgres:YOUR_PASSWORD@localhost:5432/support_db`

Start the backend from the `backend` folder:
```powershell
uvicorn app.main:app --reload
```
API docs: http://127.0.0.1:8000/docs

Tables are created automatically on first startup for this learning starter. Use Alembic migrations before production.

## 3. Frontend setup
Open a second terminal:
```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```
Open the Vite URL shown in the terminal (usually http://localhost:5173).

## 4. First use
1. Register one account with role `AGENT`.
2. Register another account with role `CUSTOMER`.
3. Log in as the customer and create a ticket.
4. Log in as the agent and view the assigned ticket.
5. Register a second agent.
6. Reassign the ticket once. A second attempt will be rejected.

## 5. API endpoints
| Method | Endpoint | Role |
|---|---|---|
| POST | `/auth/register` | Public |
| POST | `/auth/login` | Public |
| GET | `/auth/me` | Authenticated |
| POST | `/tickets` | CUSTOMER |
| GET | `/tickets/my-tickets` | CUSTOMER |
| GET | `/agent/tickets` | AGENT |
| PATCH | `/tickets/{ticket_id}/status` | Assigned AGENT |
| POST | `/tickets/{ticket_id}/reassign` | Assigned AGENT |
| GET | `/tickets/{ticket_id}/history` | Ticket customer or current/former agent |

## 6. Business rule
The backend checks `reassignment_count`, and the database has a unique constraint on `reassignment_history.ticket_id`. Reassignment updates the ticket and inserts history in one transaction. PostgreSQL row locking protects concurrent attempts.

## 7. Notes
- Do not commit `.env` files or real credentials.
- Frontend route visibility is not security; backend authorization is authoritative.
- Configure CORS and environment variables for your deployed frontend/backend domains before deployment.
