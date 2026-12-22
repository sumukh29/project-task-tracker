# Submission

Fill this in and commit it. This is the first file we open.

## Links

- **GitHub repository:** https://github.com/sumukh29/project-task-tracker
- **Live application:** https://project-task-tracker-77l0.onrender.com

## Notes for the reviewer

The free server sleeps after 15 minutes without visitors. The first page can then take about a minute to
load, and it is quick after that.

The demo data is five active projects and an archived one. The manager sees them all, and the member sees only
three of the active ones. Good places to start: `NOVA-6` is blocked by an unfinished task, and `MERC-4` is overdue.

## Demo credentials

| Role | Email | Password |
|------|-------|----------|
| Manager | manager@demo.test | **[gautam: your DEMO_PASSWORD from Render]** |
| Member | member@demo.test | **[gautam: the same password]** |

## Stack

| Layer | What you used | Why |
|-------|---------------|-----|
| Frontend | React 19, TypeScript, Vite | **[gautam: your reason]** |
| Backend | Node 22, Express 5, TypeScript, handwritten SQL | **[gautam: your reason]**. For the SQL, see decision 9. |
| Database | PostgreSQL | The data is all linked, and the database itself can refuse changes to history. |
| Hosting | Render (server and browser app), Neon (database) | Both free. One address, with server and database in the same region. |

## Goal checklist

Mark each honestly. Partial is fine — say what is partial.

| # | Goal | Status | Notes |
|---|------|--------|-------|
| 1 | Accounts and roles | Done | Checked on the server for every request. Managers add people; there is no public sign-up. |
| 2 | Projects | Done | Archived projects are read-only until restored. |
| 3 | Tasks inside projects | Done | Deleting hides a task and keeps its history. Managers can still open deleted tasks. |
| 4 | A task lifecycle with rules | Done | The server sends the legal moves, and the page shows only those. |
| 5 | Assignment | Done | Removing someone from a project unassigns them, and each timeline records it. |
| 6 | Finding things | Done | Search, filters, sorting and paging all run in the database. |
| 7 | Acting on many tasks at once | Done | Each task succeeds or is refused with a reason. The CSV export follows the current filters. |
| 8 | A dashboard | Done | Counts cover the active projects the viewer can see. |
| 9 | History you cannot rewrite | Done | Database triggers refuse edits and deletes, not only the application. |
| 10 | Overdue alerts | Done | A dismissal is per person, and changing the due date clears it. |

## How much time did you actually spend?

**[gautam: only you know this. Match it to the table in docs/plan.md.]**

## What would you do next, with another 12 hours?

*Suggested by Claude. Gautam: keep what you agree with, in your own words.*

- Password reset, and changing your own password. Today a manager sets it.
- Detecting longer blocking loops (A blocks B, B blocks C, C blocks A). Those tasks can never finish until
  someone removes a link.
- Automatic tests of the browser app. The tests cover the server's rules, and the pages were checked by hand
  and with throwaway scripts.

## What are you least happy with in this codebase, and why?

*Suggested by Claude. Gautam: keep what you agree with, in your own words.*

- In Review cannot go back to In Progress, because the brief allows no other moves. A reviewer who wants changes
  has to mark the task Blocked or finish and reopen it, which real teams would find awkward.
- Text search reads every visible task. It is fine at this size and the first thing that would slow down.
- Pages do not update by themselves, so two people looking at the same task can see different things until one
  reloads.
