# PayAssured – Smart IT Asset & Subscription Management System

A full-stack internal technology management platform built with **FastAPI (Python)**, **React + TypeScript (Node.js/Vite)**, and **MySQL**. Designed to replace spreadsheets for tracking company-owned IT hardware, employee assignments, recurring software/cloud subscriptions in **INR (₹)**, upcoming renewals/warranty expiries in **IST (`Asia/Kolkata`)**, and technology budgets.

Includes **all core mandatory requirements** plus **all 14 optional bonus features**.

---

## Table of Contents

1. [Features Implemented](#features-implemented)
2. [Technology Stack](#technology-stack)
3. [Demo RBAC Credentials](#demo-rbac-credentials)
4. [Exact Project Structure](#exact-project-structure)
5. [5-Minute Setup Guide](#5-minute-setup-guide)
6. [Environment Variables](#environment-variables)
7. [REST API Reference](#rest-api-reference)
8. [IST & INR Business Logic](#ist--inr-business-logic)
9. [Screenshots](#screenshots)
10. [Deployment & Known Limitations](#deployment--known-limitations)

---

## Features Implemented

### Core Modules
- **Employee Management**: Create, list, search, filter by department/status, and update employees; enforces unique Employee ID & Email; tracks assigned asset count; restricts new asset assignments to **Active** employees.
- **IT Asset Management**: Register assets (defaults to `Available`), list, search (name, asset ID, serial number), filter (category, status, assigned employee), sort (purchase price, purchase date), update details/notes, and assign/unassign single active employees with automatic `Available` ↔ `Assigned` state transitions and blocks on `Under Maintenance` / `Retired` assets.
- **Software Subscription Management**: Register, list, filter (status, category, billing cycle), search, update cost/licenses/status/auto-renewal, one-click calendar-based **Renew Subscription**, and `< 50%` underutilization warning badges.
- **Technology Management Dashboard**: 12 live KPI cards, Recharts visualizations (Monthly Expenses by Category, IT Assets by Status), Software License Utilization cards, Upcoming Renewals (next 30 days IST), and Warranty Expiries (next 30 days IST).

### Bonus Features Implemented
- **User Authentication**: JWT Bearer authentication (`HS256`) with `bcrypt` password hashing (`/auth/login`, `/auth/register`, `/auth/me`).
- **Role-Based Access Control (RBAC)**: `admin`, `manager`, and `viewer` role guards enforced on both backend endpoints and frontend UI actions.
- **Asset Assignment History**: Automatic audit log on every assign, unassign, and status-driven unassignment (`GET /assets/{id}/history`).
- **Subscription Renewal History**: Automatic audit log on every subscription renewal (`GET /subscriptions/{id}/history`).
- **CSV Export**: Authenticated UTF-8 CSV exports for Employees, IT Assets, and Subscriptions (`/export/*.csv`).
- **QR Code Generation**: Live PNG QR code generator (`GET /assets/{id}/qrcode`) with one-click download on every Asset Detail page.
- **Email Reminders for Upcoming Renewals**: SMTP digest sender (`POST /reminders/send-upcoming`) with automatic dry-run preview mode when SMTP is unconfigured.
- **Monthly Technology Budget Configuration**: Persistent monthly INR target configurable by Admins (`/budget`).
- **Budget vs. Expense Comparison**: Dynamic variance, utilization percentage, over-budget flag, and comparison bar chart (`/dashboard/budget-vs-expense`).
- **Subscription Cost Optimization Recommendations**: Dynamic savings engine flagging underutilized seats (`< 50%`), partially unused seats (`50–75%`), and monthly high-spend plans eligible for annual billing review (`/dashboard/recommendations`).
- **Automated API Testing**: `pytest` suite covering business math, IST 30-day boundaries, calendar edge cases, auth/RBAC, histories, QR codes, CSV exports, budget, and reminders.
- **Docker & Docker Compose**: Multi-container setup (`db`, `backend`, `frontend`) with MySQL healthcheck and auto-seeding.
- **Swagger / OpenAPI Docs**: Interactive API documentation with JWT `Authorize` button at `/docs` and `/redoc`.
- **Live Deployment Blueprints**: Ready-to-use `./render.yaml` and `./frontend/vercel.json`.

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Backend** | Python 3.13, FastAPI, SQLAlchemy 2.0, PyMySQL, Pydantic v2, `python-dateutil`, `PyJWT`, `bcrypt`, `qrcode[pil]` |
| **Database** | MySQL 8.0+ (tested on MySQL 9.4) |
| **Frontend** | Node.js 22, React 18, TypeScript, Vite, Tailwind CSS, Recharts, Axios, Lucide Icons |
| **Testing** | `pytest`, FastAPI `TestClient` (`httpx`) |
| **Containers** | Docker, Docker Compose, Nginx |

---

## Demo RBAC Credentials

Seeded automatically by `db/seed.sql` for local evaluation only (all accounts are fictional):

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@payassured.demo` | `Admin@123` | Full access: employees, IT assets, subscriptions, budget configuration, reminders, exports, QR codes |
| **Manager** | `manager@payassured.demo` | `Manager@123` | Manage IT assets, assignments, subscriptions, renewals, reminders; read-only employees & budget |
| **Viewer** | `viewer@payassured.demo` | `Viewer@123` | Read-only access across all dashboards/lists + CSV exports + QR code downloads |

> Self-registration on `/login` (`POST /auth/register`) creates accounts with the least-privileged `viewer` role.

---

## Exact Project Structure

```text
PayAssured/
├── .env.example
├── .gitignore
├── README.md
├── docker-compose.yml
├── render.yaml
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/
│       ├── __init__.py
│       ├── config.py
│       ├── database.py
│       ├── main.py
│       ├── models.py
│       ├── schemas.py
│       ├── security.py
│       ├── routers/
│       │   ├── assets.py
│       │   ├── auth.py
│       │   ├── budget.py
│       │   ├── dashboard.py
│       │   ├── employees.py
│       │   ├── exports.py
│       │   ├── reminders.py
│       │   └── subscriptions.py
│       └── services/
│           ├── calculations.py
│           └── dashboard.py
├── db/
│   ├── schema.sql
│   └── seed.sql
├── frontend/
│   ├── Dockerfile
│   ├── index.html
│   ├── nginx.conf
│   ├── package-lock.json
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   ├── vercel.json
│   ├── vite.config.ts
│   └── src/
│       ├── App.tsx
│       ├── index.css
│       ├── main.tsx
│       ├── vite-env.d.ts
│       ├── api/
│       │   └── client.ts
│       ├── components/
│       │   ├── AuthContext.tsx
│       │   ├── Layout.tsx
│       │   ├── ToastContext.tsx
│       │   └── UI.tsx
│       ├── pages/
│       │   ├── AssetCreatePage.tsx
│       │   ├── AssetDetailPage.tsx
│       │   ├── AssetListPage.tsx
│       │   ├── BudgetInsightsPage.tsx
│       │   ├── DashboardPage.tsx
│       │   ├── EmployeesPage.tsx
│       │   ├── LoginPage.tsx
│       │   ├── SubscriptionCreatePage.tsx
│       │   ├── SubscriptionDetailPage.tsx
│       │   └── SubscriptionListPage.tsx
│       ├── types/
│       │   └── index.ts
│       └── utils/
│           └── format.ts
├── screenshots/
│   └── README.md
└── tests/
    └── test_api.py
```

---

## 5-Minute Setup Guide

### Option A: Local Development (MySQL + Python + Node.js)

**Prerequisites:** Python 3.11+, Node.js 18+, MySQL 8.0+.

```bash
# 1. Configure environment variables (set DB_PASSWORD and JWT_SECRET_KEY in .env)
cp .env.example .env

# 2. Create MySQL schema (7 tables) and seed fictional sample data
mysql -u root -p < db/schema.sql
mysql -u root -p < db/seed.sql

# 3. Install & start FastAPI backend (Terminal 1)
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
backend/.venv/bin/uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000

# 4. Install & start React frontend (Terminal 2)
npm --prefix frontend install
npm --prefix frontend run dev
```

Open:
- **App:** `http://127.0.0.1:5173` (click **Admin** on the login screen for one-click demo login)
- **Swagger UI:** `http://127.0.0.1:8000/docs`

**Run automated backend tests & production frontend build:**
```bash
backend/.venv/bin/pytest tests/test_api.py -v
npm --prefix frontend run build
```

### Option B: Docker Compose

```bash
cp .env.example .env
# Optional: customize DB_PASSWORD and JWT_SECRET_KEY in .env
docker compose up --build
```

MySQL automatically initializes `db/schema.sql` and `db/seed.sql` on first boot:
- **Frontend (Nginx):** `http://localhost:5173`
- **Backend (FastAPI):** `http://localhost:8000`
- **Swagger UI:** `http://localhost:8000/docs`

---

## Environment Variables

See [.env.example](./.env.example) for the full template. Never commit `.env`.

| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `DB_HOST` | MySQL host | `127.0.0.1` |
| `DB_PORT` | MySQL port | `3306` |
| `DB_NAME` | Database name | `payassured_itam` |
| `DB_USER` | MySQL user | `root` |
| `DB_PASSWORD` | MySQL password | *(set locally in `.env`)* |
| `DATABASE_URL` | Optional full SQLAlchemy URL (overrides `DB_*`) | `mysql+pymysql://...` |
| `BACKEND_HOST` / `BACKEND_PORT` | Uvicorn bind host/port | `127.0.0.1` / `8000` |
| `CORS_ORIGINS` | Allowed frontend origins (comma-separated) | `http://localhost:5173,http://127.0.0.1:5173` |
| `APP_TIMEZONE` | Application timezone for 30-day windows | `Asia/Kolkata` |
| `JWT_SECRET_KEY` | Signing secret for JWT Bearer tokens | *(random 48+ char secret)* |
| `JWT_ALGORITHM` | JWT algorithm | `HS256` |
| `JWT_EXPIRE_MINUTES` | Token lifetime in minutes | `720` |
| `SMTP_HOST` / `SMTP_PORT` | Optional SMTP server for renewal emails | *(empty = dry-run preview)* |
| `SMTP_USERNAME` / `SMTP_PASSWORD` | Optional SMTP credentials | *(empty)* |
| `SMTP_FROM_EMAIL` / `SMTP_USE_TLS` | Sender address & STARTTLS toggle | `noreply@payassured.example.com` / `true` |
| `VITE_API_BASE_URL` | Backend base URL for Vite frontend | `http://127.0.0.1:8000` |

---

## REST API Reference

All endpoints except `/`, `/health`, `/auth/login`, and `/auth/register` require `Authorization: Bearer <token>`.

| Group | Method | Endpoint | Role | Description |
| :--- | :--- | :--- | :--- | :--- |
| **Health** | `GET` | `/` , `/health` | Public | Service info & liveness check |
| **Auth** | `POST` | `/auth/login` | Public | Authenticate user and return JWT token |
| **Auth** | `POST` | `/auth/register` | Public | Register a new `viewer` user |
| **Auth** | `GET` | `/auth/me` | Any | Get current authenticated user profile |
| **Employees** | `POST` | `/employees` | `admin` | Create employee (unique `employee_id` & `email`) |
| **Employees** | `GET` | `/employees` | Any | List employees (`?department=&status=&search=`) |
| **Employees** | `GET` | `/employees/{id}` | Any | Get employee details & assigned assets |
| **Employees** | `PATCH` | `/employees/{id}` | `admin` | Update employee details or status |
| **IT Assets** | `POST` | `/assets` | `admin`, `manager` | Register asset (defaults to `Available`) |
| **IT Assets** | `GET` | `/assets` | Any | List assets (`?category=&status=&assigned_employee_id=&search=&sort_by=&sort_order=`) |
| **IT Assets** | `GET` | `/assets/{id}` | Any | Get asset details |
| **IT Assets** | `PATCH` | `/assets/{id}` | `admin`, `manager` | Update asset details/status/notes (auto-unassigns if moved off `Assigned`) |
| **IT Assets** | `POST` | `/assets/{id}/assign` | `admin`, `manager` | Assign `Available` asset to `Active` employee & log history |
| **IT Assets** | `POST` | `/assets/{id}/unassign` | `admin`, `manager` | Unassign asset, reset to `Available` & log history |
| **IT Assets** | `GET` | `/assets/{id}/history` | Any | Asset assignment audit timeline |
| **IT Assets** | `GET` | `/assets/{id}/qrcode` | Any | Generate PNG QR code for asset |
| **Subscriptions** | `POST` | `/subscriptions` | `admin`, `manager` | Create subscription |
| **Subscriptions** | `GET` | `/subscriptions` | Any | List subscriptions (`?status=&category=&billing_cycle=&search=`) |
| **Subscriptions** | `GET` | `/subscriptions/{id}` | Any | Get subscription with computed INR & license metrics |
| **Subscriptions** | `PATCH` | `/subscriptions/{id}` | `admin`, `manager` | Update details, cost, licenses, status, or auto-renewal |
| **Subscriptions** | `POST` | `/subscriptions/{id}/renew` | `admin`, `manager` | Renew `Active` subscription (calendar cycle math) & log history |
| **Subscriptions** | `GET` | `/subscriptions/{id}/history` | Any | Subscription renewal audit history |
| **Dashboard** | `GET` | `/dashboard/summary` | Any | Consolidated 12+ KPI summary metrics (IST) |
| **Dashboard** | `GET` | `/dashboard/expenses` | Any | Category/provider expenses, asset distributions, license utilization |
| **Dashboard** | `GET` | `/dashboard/upcoming-renewals` | Any | Active renewals & non-retired warranties due in 30 days (IST) |
| **Insights** | `GET` | `/dashboard/budget-vs-expense` | Any | Monthly/annual budget vs. actual active spend |
| **Insights** | `GET` | `/dashboard/recommendations` | Any | Dynamic cost-saving recommendations |
| **Budget** | `GET` | `/budget` | Any | Get configured monthly technology budget |
| **Budget** | `PATCH` | `/budget` | `admin` | Update monthly technology budget |
| **Exports** | `GET` | `/export/employees.csv`, `/export/assets.csv`, `/export/subscriptions.csv` | Any | Download UTF-8 CSV exports |
| **Reminders** | `POST` | `/reminders/send-upcoming` | `admin`, `manager` | Send 30-day renewal digest via SMTP or return dry-run preview |

---

## IST & INR Business Logic

- **Currency & Precision**: All monetary values are stored as `DECIMAL(12, 2)` in MySQL, computed using Python `Decimal` with `ROUND_HALF_UP` to 2 decimal places (`calculations.py`), and formatted in Indian Rupees (`₹` with `en-IN` lakh/crore grouping and `tabular-nums` alignment).
- **Recurring Expense Normalization (Active subscriptions only — `Expired` & `Cancelled` excluded)**:
  - **Monthly Equivalent**: Monthly `cost / 1`, Quarterly `cost / 3`, Half-Yearly `cost / 6`, Yearly `cost / 12`.
  - **Annual Equivalent**: Monthly `cost × 12`, Quarterly `cost × 4`, Half-Yearly `cost × 2`, Yearly `cost × 1`.
- **License Utilization & Unused Cost**:
  - `License Utilization (%) = (used_licenses / total_licenses) × 100` — flagged with an amber warning badge whenever `< 50%`.
  - `Estimated Monthly Unused License Cost = monthly_equivalent_cost × (unused_licenses / total_licenses)`.
- **Calendar-Based Renewals**: Uses `dateutil.relativedelta` (`months=1`, `months=3`, `months=6`, `years=1`), so `15 Jan 2027` advances to `15 Feb 2027`, `15 Apr 2027`, `15 Jul 2027`, or `15 Jan 2028`, and month-ends clamp accurately (e.g., `31 Jan 2026` → `28 Feb 2026`).
- **Non-Overlapping Optimization Savings**: Annual-billing switch savings (~10%) are estimated only on retained spend (`monthly_eq - unused_cost`) if a subscription is already flagged for underutilized seat reduction.
- **IST 30-Day Window (`Asia/Kolkata`)**: `today_ist()` resolves the current calendar date in `ZoneInfo("Asia/Kolkata")`. Upcoming renewals and warranty expiries include the inclusive range `[today_ist, today_ist + 30 days]`, excluding `Expired`/`Cancelled` subscriptions and `Retired` assets.

---

## Screenshots

Save the UI screenshots in `./screenshots/` using the filenames below to render them automatically:

### 1. Technology Management Dashboard
![Technology Management Dashboard](./screenshots/dashboard.png)

### 2. IT Asset List Page
![IT Asset List Page](./screenshots/asset-list.png)

### 3. IT Asset Detail Page (QR Code & Assignment History)
![IT Asset Detail Page](./screenshots/asset-detail.png)

### 4. Software Subscription List Page
![Software Subscription List Page](./screenshots/subscription-list.png)

### 5. Software Subscription Detail Page (Renewal History)
![Software Subscription Detail Page](./screenshots/subscription-detail.png)

### 6. Budget, Cost Optimization & Reminders *(Bonus)*
![Budget & Insights](./screenshots/budget-insights.png)

---

## Deployment & Known Limitations

### Live Deployment Blueprint
1. Push this repository to a public GitHub repository (`.env` is gitignored).
2. **Backend (Render)**: Create a Blueprint using [./render.yaml](./render.yaml), provision a cloud MySQL database (e.g., Railway / Aiven / PlanetScale), run `db/schema.sql` and `db/seed.sql`, and set `DATABASE_URL` and `CORS_ORIGINS`.
3. **Frontend (Vercel)**: Import the repository with Root Directory set to `frontend` (uses [./frontend/vercel.json](./frontend/vercel.json) for SPA routing) and configure `VITE_API_BASE_URL` to your deployed backend URL.

### Known Limitations
- **Screenshots**: Capture and place the PNGs listed in [./screenshots/README.md](./screenshots/README.md) into `./screenshots/` before final GitHub submission.
- **SMTP Email Delivery**: Renewal email reminders run in **dry-run preview mode** until valid `SMTP_HOST`, `SMTP_USERNAME`, and `SMTP_PASSWORD` credentials are provided in `.env`.
- **Test Database**: `tests/test_api.py` runs against an isolated in-memory SQLite database via SQLAlchemy dependency overrides so tests execute fast without mutating your local MySQL data.
