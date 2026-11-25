# UniSphere AI

**Intelligent University Management & AI Decision Support System**

A role-based university management platform with eleven database-backed modules and
an explainable, traditional machine-learning risk engine. Every dashboard figure is
read from live application records — no hardcoded demo statistics.

---

## Technology stack

| Layer | Choice |
| --- | --- |
| Framework | TanStack Start v1 (React 19, full-stack SSR) |
| Language | TypeScript |
| Styling | Tailwind CSS v4 + shadcn/ui primitives |
| Database & auth | Lovable Cloud (Supabase) — Postgres, RLS, auth, private storage |
| Charts | Recharts |
| Validation | Zod + React Hook Form |
| Tests | Vitest + Testing Library |
| Build | Vite 8 |

## Roles

Seven roles, each with its own dashboard and server-side permissions:

**Admin · Student · Faculty · HOD · Dean · HR · Accounts**

- Students self-register; staff accounts are created by an Admin.
- Role checks run on the server and in database row-level-security policies — the
  browser's role selection is never trusted.
- Unauthorized requests are rejected before any data is returned.

## Modules

| Module | What it does |
| --- | --- |
| Student management | Profiles, enrollment number, course/branch/semester, search and filtering |
| Faculty management | Employee ID, department, designation, subject allocation, directory |
| Departments | Create/update, codes, HOD assignment, department-wise statistics |
| Attendance | Subject-wise marking (present/absent/late), date-wise records, duplicate prevention, percentage calculation |
| Assignments | Faculty creates, students submit, faculty reviews with marks and feedback |
| Exams & results | Exam creation, internal/external marks, result calculation, semester performance |
| Fees | Fee records, paid/pending balances, payment history, statements (simulated payments) |
| HR & payroll | Employee records, allowances/deductions, monthly payroll calculation, HR-only confidentiality |
| Complaints & requests | Categories, status tracking, staff responses, leave requests |
| Notifications | Role-targeted announcements, deadline and fee reminders |
| Documents | Upload to private storage with type/size validation and role-restricted access |

## AI / machine learning

`src/lib/ml-risk.ts` implements a **deterministic, explainable logistic-regression-style
scoring model** — strictly traditional, no LLM, no RAG, no generative AI API.

- **Features:** attendance percentage, examination average, assignment performance, previous academic history.
- **Output:** Low / Medium / High risk with a risk probability and per-factor contribution weights.
- **Explanations:** each prediction lists the contributing factors and their impact, so users can see *why* a risk level was assigned.
- **Analytics:** semester performance trends, faculty workload, department comparisons, attendance and risk distribution.

> **Model limitations (important):** the weights are synthetic academic demonstration
> values, not scientifically validated. Predictions are decision-support indicators
> only and are **not** definitive judgments about any student.

## Project structure

```
src/
  routes/
    index.tsx            landing page
    login.tsx            sign in
    register.tsx         student self-registration
    reset-password.tsx   password reset
    _authenticated/      signed-in pages (one file per module)
      dashboard.tsx      role-aware dashboard
      students.tsx faculty.tsx departments.tsx attendance.tsx
      assignments.tsx exams.tsx fees.tsx hr-payroll.tsx
      requests.tsx announcements.tsx documents.tsx analytics.tsx
      users.tsx          admin: staff provisioning & roles
      profile.tsx
  lib/
    ml-risk.ts           risk model & academic analytics
    admin.functions.ts   server-side staff provisioning
    auth.tsx             session + role context
  components/
    AppShell.tsx         sidebar, top bar, profile menu
  test/                  automated tests
supabase/                backend config & migrations
```

## Local development

Requires Node.js 20+.

```sh
git clone <repository-url>
cd <repository-name>
cp .env.example .env      # fill in your backend values
npm install
npm run dev               # http://localhost:8080
```

```sh
npm run test              # run the test suite
npm run lint              # eslint
npm run build             # production build
```

## Security notes

- CSRF protection stays enabled; no security middleware is disabled for the demo.
- All queries go through the backend client with parameterised access — no string-built SQL.
- Uploads are validated by extension **and** MIME type, stored in a private bucket, and served only to authorised roles.
- Confidential HR/payroll data is visible only to HR and Admin.
- `.env` is git-ignored; only `.env.example` is committed.

## Deployment

**Lovable publish (default):** click **Publish → Publish changes** in the editor. The
app, server functions and server routes go live from the published snapshot; database
migrations and data apply immediately.

**Self-hosting / Render:** the build output is a standard Node server. Follow
[Self-hosting guide](https://docs.lovable.dev/tips-tricks/self-hosting), then set the
`VITE_SUPABASE_*` environment variables from `.env.example` in your host's dashboard
and run `npm run build` followed by the host's start command. Real payment processing
is intentionally not wired up — fee payments are simulated records.

## GitHub workflow

1. In Lovable: **Project settings → Git → connect GitHub** (creates a private repository).
2. Every change made in Lovable is committed and pushed to the synced branch automatically.
3. Push your own commits to that branch and Lovable pulls them back into the editor.

## Academic note

Built as a second-year B.Tech Computer Science & Engineering Software Engineering
project. Functionality, reliability and presentation quality were prioritised over
unnecessary complexity.
