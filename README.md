# EchoBrains CSR Drive Portal

A full-stack web platform for conducting **EchoBrains CSR campus-drive online assessments**.
It provides an **Admin Portal** to manage colleges, courses, exams and questions, and a
secure **Student Portal** for registration, a proctored exam, and result viewing.

> For the exhaustive feature specification, design system and data-model notes, see
> [`Document 2.md`](./Document%202.md).

---

## Roles

| Role    | Capabilities                                                                 |
| ------- | ---------------------------------------------------------------------------- |
| **Admin**   | Manages colleges, courses, exams, questions; views live analytics; exports CSV. |
| **Student** | Registers, logs in with an exam code, takes the proctored exam, views results. |

---

## Tech Stack

**Frontend** (`/frontend`)
- React 18 + Vite 6
- React Router v6
- Tailwind CSS 3 (+ custom `index.css` component classes: `eb-card`, `eb-input`, `eb-btn`, …)
- Axios for API calls (`src/utils/api.js`)

**Backend** (`/backend`)
- Node.js + Express 4
- MongoDB + Mongoose 8
- JSON Web Tokens (JWT) for admin auth; custom `x-admin-url-key` prefix check
- `multer` (CSV question upload), `csv-parser`, `cors`, `dotenv`

**Database**: MongoDB (`echobrains_csr`)

---

## Project Structure

```
CSR/
├── backend/
│   ├── server.js                 # Express app, CORS, route mounting, Mongo connect
│   ├── .env                      # PORT, MONGO_URI, JWT_SECRET, ADMIN_* (see Setup)
│   ├── models/                   # College, StudentPortal, Course, Test, Question, ActivityLog
│   ├── controllers/              # *Controller.js
│   ├── routes/                   # auth, dashboard, college, course, exam, question,
│   │                             #   studentAuth, studentExam
│   ├── middleware/               # adminAuth, studentAuth
│   └── scripts/                  # seedDemoData.js (41 colleges), clearTests.js, resetData.js
├── frontend/
│   └── src/
│       ├── App.jsx               # Route/screen coordinator + ErrorBoundary
│       ├── components/
│       │   ├── Login.jsx, Register.jsx, RulesPage.jsx,
│       │   ├── ExamPage.jsx, ResultPage.jsx, AdminLogin.jsx
│       │   ├── ErrorBoundary.jsx
│       │   └── dashboard/        # Overview, CollegesView, CoursesView,
│       │                          #   ExamsView, QuestionsView, AdminDashboard
│       ├── context/AdminContext.jsx
│       └── utils/                # api.js, stateCodes.js
├── Document 2.md                 # Detailed product/design specification
└── PROJECT_DOCUMENTATION.md      # Narrative: motive, features, challenges, conclusion
```

---

## Prerequisites

- Node.js (18+)
- MongoDB (local instance or Atlas URI)

---

## Setup & Installation

### 1. Backend

```bash
cd backend
npm install
```

Create `backend/.env` (a working example already ships in the repo):

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/echobrains_csr
JWT_SECRET=supersecretjwtkey_please_change
ADMIN_URL_KEY=benki
ADMIN_EMAIL=admin@echobrains.com
ADMIN_PASSWORD=adminpassword
```

- The **Admin Portal** is reached at the URL **`/<ADMIN_URL_KEY>/admin`** (e.g. `/benki/admin`). The URL key always reflects `ADMIN_URL_KEY` in `.env` — change the key, restart the backend, and visit `/<newkey>/admin`; the frontend auto-detects the new key from the URL and any stale session is redirected automatically.
- Seed the demo data (41 master colleges + sample courses):

```bash
npm run seed
```

Start the server:

```bash
npm start        # or: npm run dev  (same — node server.js)
```

Server listens on `http://localhost:5000`.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev      # Vite dev server on http://localhost:3000
```

Production build:

```bash
npm run build    # outputs to frontend/dist
npm run preview  # serve the build
```

> The frontend expects the backend on `http://localhost:5000` (see `src/utils/api.js`).

---

## Scripts

| Location | Command         | Description                          |
| -------- | --------------- | ------------------------------------ |
| backend  | `npm start`     | Run the Express API (port 5000)      |
| backend  | `npm run seed`  | Seed colleges / courses / exams      |
| frontend | `npm run dev`   | Vite dev server (port 3000)         |
| frontend | `npm run build` | Production build → `dist/`           |
| frontend | `npm run preview` | Preview the production build       |

---

## API Overview

All routes are mounted under `/api`.

**Student (public auth + protected exam)**
- `POST /student/auth/register` — register a student (no exam code needed)
- `POST /student/auth/login` — login with email + exam code + college name
- `GET  /student/auth/me` *(protected)* — current student info
- `POST /student/auth/validate-exam-code` *(protected)*
- `GET  /student/exam`, `POST /student/exam/start`, `POST /student/exam/save-progress`,
  `POST /student/exam/submit`, `GET /student/exam/time-status` *(protected)*

**Admin (require `x-admin-url-key` + JWT)**
- `POST /admin/auth/login`
- `GET  /admin/dashboard/overview|locations|colleges`
- `GET  /admin/dashboard/colleges/:collegeId/students`
- `GET  /admin/dashboard/colleges/:collegeId/export` (CSV)
- `POST /admin/colleges/public` — **public** college list for student registration autocomplete
- `GET|POST|PUT|PATCH /admin/colleges`, `GET|POST|PUT|PATCH /admin/courses`,
  `GET|POST /admin/exams`, `POST|GET /admin/questions/upload|upload-history`

> Full endpoint list and request/response shapes are documented in
> [`Document 2.md`](./Document%202.md).

---

## State / Geography Convention

Colleges carry a `state` field stored as a **short code**:

| State             | Code |
| ----------------- | ---- |
| Karnataka         | KA   |
| Andhra Pradesh    | AP   |
| Maharashtra       | MH   |

`frontend/src/utils/stateCodes.js` maps full names ↔ codes and is used by the Overview,
Colleges and Registration screens.

---

## Key Flows

**Student 3-step workflow**
1. **Register** (`/`) — personal + academic details, college-name autocomplete,
   manual District / State, course selection.
2. **Login** — email + 7-char exam code + college name → personalized welcome.
3. **Rules → Exam → Result** — proctored, full-screen, auto-submits on tab switch / AI-tool use.

**Admin workflow**
- Admin Dashboard → Overview (live metrics + per-college analytics) →
  Colleges / Courses / Exams / Questions management.

---

## Recent Changes (this session)

- Overview & Colleges: added **State** column + **State filter**; state shown as KA/AP/MH codes.
- Register & Login: **College Name Autocomplete** added to both Registration and Login pages for guaranteed accuracy.
- Database: Removed legacy `Student.js` model (consolidated to `StudentPortal`).
- Seeding: `seedDemoData.js` seeds exactly 41 Karnataka colleges with verified KCET codes.
  autocomplete** with District/State, and a scrollable content area.
- Rules page: removed the obsolete per-question timer rule; added a **red anti-cheat warning banner**.
- Login: added the "exam timer starts on login" urgency note.
- Backend: added public `GET /admin/colleges/public` and a `state` field on `StudentPortal`.
- Reliability: added a top-level **ErrorBoundary** (no more silent white screens).

See [`PROJECT_DOCUMENTATION.md`](./PROJECT_DOCUMENTATION.md) for the full narrative,
challenges encountered, and resolutions.

---

## References

- [`Document 2.md`](./Document%202.md) — detailed product & design specification
- [`PROJECT_DOCUMENTATION.md`](./PROJECT_DOCUMENTATION.md) — project narrative, challenges, conclusion
