# Architecture

> **Draft wording by Claude, 2026-12-22**, describing the code as built. Gautam: put this in your own words
> before submitting.

## What are the moving pieces, and how do they talk to each other?

```
Browser (React)  --HTTPS, JSON under /api-->  Express server  --SQL over TLS-->  PostgreSQL
```

- **Browser app (`web/`).** Shows pages and sends requests. It holds no rules of its own: the server tells
  it which status moves are legal, and it draws those buttons.
- **Server (`server/`).** Checks who is asking, applies the rules, and runs handwritten SQL. It also
  serves the browser app's files, so there is one address and no cross-site setup.
- **Database.** Stores everything, sign-in sessions included. It also enforces the rules that must never
  be broken, such as "history cannot change" and "only project members can be assigned".

The server code is split by subject. The files that matter most are:

| File | Its one job |
|---|---|
| `server/src/projects/access.ts` | Which projects a person can see. Every task query uses it. |
| `server/src/tasks/lifecycle.ts` | Which status moves are legal, and why others are refused |
| `server/src/tasks/history.ts` | Writing and reading the timeline |
| `server/src/tasks/search.ts` | Turning filters into SQL. The list, CSV file, alerts and dashboard share it. |
| `server/src/tasks/bulk.ts` | Running a single-task change once per selected task and reporting each result |
| `server/migrations/` | The tables, triggers and constraints, in order |

## Where does each piece run?

- **The server and the browser app's files:** one free Render web service in Singapore, set up by
  `render.yaml`. When it starts, it creates any missing tables, then the demo data.
- **The database:** Neon's free PostgreSQL, also in Singapore. Most requests make several queries, so the
  two should be close together.
- **Secrets:** `DATABASE_URL` and `DEMO_PASSWORD` are environment variables in Render, never in the repository.

## What is the request path for one representative user action, end to end?

Sam moves a task to Done.

1. The task page shows a "Move to Done" button only because the server listed Done as a legal move.
   Clicking it sends `POST /api/tasks/12/status` with `{"status": "done"}` (`web/src/task/StatusMoves.tsx`).
2. `requireUser` reads the session cookie, finds the session in the database, and loads Sam's current
   role. No valid session means a 401.
3. The route checks the shape of the request. An unknown status means a 400.
4. `moveTask` (`server/src/tasks/actions.ts`) opens a transaction. It looks the task up among the projects
   Sam can see, so a task elsewhere is a 404 and Sam does not learn that it exists.
5. It locks the project's row, then reads the task again in case it changed while waiting.
6. `checkMove` compares the current status, the new one, and any unfinished blocking tasks. An illegal
   move stops here with a message saying why, and nothing is saved.
7. It updates the task, adds "status: In Review → Done" to the timeline with Sam's name, and commits. Both
   are saved or neither is.
8. The browser loads the task again and shows the new status, timeline and legal moves. If the move was
   refused, it shows the server's message.

## What did you decide *not* to build, and why?

- **Most of the stretch ideas.** The brief says they cannot make up for a missing goal. Only cycle detection was
  added, after all ten were done, because tasks that block each other in a loop can never finish.
- **Public sign-up and password reset.** Managers add people. A reset needs an email service, which the
  brief does not ask for.
- **Live updates.** You see other people's changes when a page loads. The server checks every change
  against the current data, so an old page cannot cause a wrong move.
- **Background jobs.** "Overdue" is worked out when someone asks, so nothing has to run at midnight. That
  suits a free server that sleeps.
- **A separate host for the browser app.** One service is simpler to deploy and explain (decision 5).
- **An ORM and a charting library.** See decision 9 for the first. The one chart is a row of columns, which
  needs about 30 lines.
