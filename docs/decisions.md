# Decisions

> **Draft wording, 2026-12-22.** Decision 1 was made by gautam. The rest were proposed by Claude and confirmed
> by gautam the same day. Put the reasons in your own words before submitting.
>
> The brief requires at least one decision that was later reversed. That is decision 10.

## Decision 1: React, Node/Express and PostgreSQL

- **Status:** chosen by gautam, 2026-12-22
- **Chose:** React in the browser, Express on the server, PostgreSQL for data.
- **Rejected:** **[gautam: which alternatives did you consider?]**
- **Why:** **[gautam: your own reason, for example what you can explain most confidently.]** The data also
  suits a relational database, since projects, people and tasks are all linked.

## Decision 2: Deleting a task hides it and keeps its history

- **Status:** proposed by Claude, confirmed by gautam 2026-12-22; the brief leaves this open
- **Chose:** Deleting sets `deleted_at`. The task disappears from every list, count, alert and export.
  Its timeline is kept with a final "deleted" entry, and managers can open it read-only. It also stops
  blocking other tasks, and their timelines record that.
- **Rejected:** Really deleting the row and its history. Banning deletion.
- **Why:** Goal 1 says managers can delete tasks and goal 9 says nothing in a timeline can be deleted,
  even by managers. Hiding the task is the only way to meet both. The cost is that every task query must
  leave out deleted tasks, so that condition lives in one shared place.

## Decision 3: A reopened task returns to In Progress

- **Status:** proposed by Claude, confirmed by gautam 2026-12-22; the brief leaves this open
- **Chose:** Done → In Progress. The completion date is cleared, so the task leaves "completed" counts
  until it is finished again.
- **Rejected:** Backlog, or In Review.
- **Why:** Reopening means someone found more work to do. Backlog suggests it never started, and In
  Review suggests it is ready to check. The cost is that reopening can lower a past week's bar on the
  dashboard chart.

## Decision 4: Members can create and edit tasks in their own projects

- **Status:** proposed by Claude, confirmed by gautam 2026-12-22; the brief leaves this open
- **Chose:** Members can create, edit, move, assign and comment on any task in projects they belong to.
  Only managers can delete tasks. Managers see every project.
- **Rejected:** Only managers create tasks. Members edit only tasks assigned to them.
- **Why:** The brief lists what members cannot do, and creating or editing tasks is not on that list. It
  also wants staff to move work forward themselves. The timeline shows who changed what, so open editing
  is still accountable.

## Decision 5: One Render service, with the database on Neon

- **Status:** proposed by Claude, confirmed by gautam 2026-12-22; free limits checked 2026-12-22
- **Chose:** Express on Render serves both the API and the built React files from one URL. The
  PostgreSQL database is on Neon.
- **Rejected:**
  - *Supabase for the database:* it pauses a free project after a week without activity, and someone has
    to resume it by hand. A reviewer might open the link weeks later.
  - *Render's own free database:* it expires 30 days after it is created.
  - *Vercel for the browser side:* it works, but adds a second deployment and cross-site cookie setup.
- **Why:** Neon sleeps after 5 minutes and wakes by itself on the next query. One URL also keeps sign-in
  cookies simple. The cost is that Render's free server sleeps after 15 minutes and takes about a minute
  to wake, which `SUBMISSION.md` must mention.
- **Sources:** [Render free limits](https://render.com/docs/free),
  [Supabase pausing](https://supabase.com/kb/faqs/platform/free-project-pausing),
  [Neon plans](https://neon.com/docs/introduction/plans.md),
  [Neon and Supabase compared, by Neon](https://neon.com/guides/neon-vs-supabase-free-plan)

## Decision 6: The database refuses changes to history

- **Status:** proposed by Claude, confirmed by gautam 2026-12-22
- **Chose:** One `task_events` table for changes and comments, with triggers that refuse updates and
  deletes.
- **Rejected:** Simply not offering an edit endpoint. A separate comments table.
- **Why:** A missing endpoint is only a promise that a later bug could break. One table means the
  timeline is one query, and comments get the same protection. The cost is that a typo in a comment
  cannot be fixed, which is what the brief asks for.

## Decision 7: Changing a due date deletes its dismissals

- **Status:** proposed by Claude, confirmed by gautam 2026-12-22
- **Chose:** A dismissal is one row per person and task. Any due date change deletes that task's
  dismissals in the same transaction.
- **Rejected:** Storing the dismissed due date and comparing it with the current one.
- **Why:** Comparing fails when a date is moved and then moved back: the dates match again and the alert
  stays hidden, although it changed. The cost is that single and bulk edits must share one function.

## Decision 8: Sessions in the database, not JWTs

- **Status:** proposed by Claude, confirmed by gautam 2026-12-22
- **Chose:** A random token in a cookie that page scripts cannot read, with its hash in `sessions`.
- **Rejected:** A signed token (JWT) kept in the browser's storage.
- **Why:** Signing out ends the session immediately, and a role change applies on the next request. The
  cost is one small extra query per request.

## Decision 9: Written SQL instead of an ORM

- **Status:** proposed by Claude, confirmed by gautam 2026-12-22
- **Chose:** TypeScript with the `pg` library and SQL migration files. All user input is passed as query
  parameters.
- **Rejected:** Prisma or another ORM. Plain JavaScript.
- **Why:** The filtered list, dashboard and constraints are easier to explain as SQL than as an ORM's
  generated queries. TypeScript catches mismatched fields between server and browser. The cost is more
  typing for simple queries.

## Decision 10: Changes lock the whole project, not single tasks

- **Status:** made by Claude while building session 2; to be confirmed by gautam
- **First chose:** Moving a task to Done locks that task and its blockers. This was in the confirmed table
  design (commit `4b1e897`).
- **Later reversed:** While building session 2, it became clear that this protected only one rule. Someone
  could still edit a task while its project was being archived, for example. Now every change to a project
  or its tasks first locks the project's row until it is saved.
- **Why:** Several rules involve more than one row: task numbers, archiving, membership, and blocking
  tasks. One lock covers all of them, and there is one rule to remember. The cost is that two changes in
  the same project wait for each other. Each takes milliseconds and reading never waits, so a team this
  size should not notice.

## Smaller rules, also confirmed

- **Status moves are exactly those in the brief.** In Review cannot go back to In Progress, because the
  brief says any other jump must be refused.
- **"Blocked" and "has a blocking task" are separate.** A blocking task only prevents Done. It does not
  change the status by itself.
- **A Done task cannot be given an unfinished blocker.** Reopen it first.
- **Blocking loops of any length (A → B → C → A) are refused.** The first version caught only two tasks
  blocking each other, because the brief lists longer loops as a stretch idea. They were added once all ten
  goals were done, since tasks in a loop can never finish. The project lock from decision 10 makes the check safe:
  nobody can add another link between the check and the save.
- **Search also finds a task by its whole key**, such as `NOVA-6`. A partial key finds nothing, because
  `NOVA-1` would otherwise also find `NOVA-10`.
- **Overdue** means the due date is before today in one company time zone, set by
  `COMPANY_TIME_ZONE` (India's by default). Weeks
  start on Monday, and "due this week" runs from today to Sunday, so it never overlaps with overdue.
- **Everyone sees alerts for the overdue tasks they can see.** Only assignees can dismiss one, and only
  for themselves.
- **Archived projects** are read-only, and their tasks are left out of default lists, the dashboard and
  alerts.
- **A project's owner is always a member of it.** Change the owner before removing them. Owning a
  project gives no extra permissions.
- **There is no public sign-up.** Managers add people. The brief asks only for sign-in.
- **Bulk changes run in the order the tasks are listed.** If a task comes before its own blocker, moving
  both to Done refuses the first one. Applying the change again to that task then works.
- **CSV cells that start with `=`, `+`, `-` or `@` get a leading quote mark**, so that a spreadsheet does
  not run a task title as a formula.
- **On the dashboard, a task with two assignees counts once for each,** so that breakdown can add up to
  more than the total.
