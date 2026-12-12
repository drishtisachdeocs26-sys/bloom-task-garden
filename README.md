# 🌸 Bloom: Student Task Garden

**Minor Project (Individual) · Web Development · EJS, Node.js, Express.js, MongoDB**

Bloom is a Student Task Management System with one twist: **every task is a plant.**
Add a task and it is a *seed*. Start working and it *sprouts*. Complete it and it *blooms*.
If a deadline passes, the plant *wilts* until you deal with it.

## What makes it different

| Feature | How it works |
|---|---|
| **Status is a growing plant** | Pending = seed 🌰, In Progress = sprout 🌿, Completed = bloom 🌸. Drawn as SVG, no images needed. |
| **Category = flower species** | Study = Poppy, Assignment = Sunflower, Exam = Lavender, Project = Bluebell, Personal = Peony, Health = Daisy. |
| **Wilting overdue tasks** | Overdue plants turn grey and droop, so you see the damage at a glance. |
| **Urgency heat ("Focus now")** | Score = priority weight x deadline proximity. The dashboard ranks your top 3 tasks automatically. |
| **Focus timer = watering** | Run a 10/25/45 min Pomodoro on any task. Minutes are saved, and starting one sprouts a pending seed. |
| **Streak, XP and levels** | 10 XP per bloom + 1 XP per 5 focus minutes. Levels from Seedling to Forest Sage. |
| **Garden view** | A full garden of all your tasks, plus a 7-day "blooms this week" chart. |

## Required modules (all covered)

1. **User Authentication**: register, login, logout; bcrypt password hashing; session auth stored in MongoDB.
2. **Dashboard**: total / pending / in-progress / completed counts, upcoming tasks for the next 7 days.
3. **Task Management**: create, view, edit, delete; title, description, category, due date, priority.
4. **Task Status Management**: Pending, In Progress, Completed (one click on each task card). Completion time is recorded.
5. **Search and Filter**: search by title; filter by category, priority, status; sort by due date, urgency or newest.

Every query is scoped to the logged-in student, so a student can only ever see or change their own tasks.

## Run it

Requirements: Node.js 18+ and a running MongoDB (local or Atlas).

```bash
npm install
cp .env.example .env      # then edit MONGO_URI / SESSION_SECRET if needed
npm run seed              # optional demo data: demo@bloom.app / demo1234
npm start                 # http://localhost:3000
```

## Project structure

```
server.js            app setup: sessions, CSRF, routes, error pages
models/              User.js, Task.js (Mongoose schemas)
routes/              auth.js, dashboard.js (+garden), tasks.js (CRUD, status, filter, focus)
middleware/auth.js   requireAuth / redirectIfAuthed
utils/helpers.js     urgency score, due labels, streak, XP/levels
views/               EJS pages; partials/ holds head, foot, plant SVG, task card, garden grid
public/              css/style.css, js/app.js (focus timer)
seed.js              demo data
```

## Security notes

- Passwords hashed with bcrypt (12 rounds); session regenerated on login.
- CSRF token on every POST/PUT/DELETE (forms and the focus-timer fetch).
- Regex search input is escaped; query values are type-checked (no NoSQL operator injection).
- All task queries include the owner's user id; invalid ObjectIds are rejected.
- EJS escapes output by default (`<%= %>`), preventing XSS.

## Viva talking points

- Why sessions instead of JWT: server-rendered app, simple revocation, httpOnly cookie.
- How the urgency score works and why overdue tasks keep heating up.
- How `?_method=PUT/DELETE` (method-override) lets plain HTML forms use REST verbs.
- Why the focus timer uses an end timestamp instead of counting ticks (accurate even if the tab is throttled).
