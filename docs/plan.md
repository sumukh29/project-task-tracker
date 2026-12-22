# Plan

## How did you break the work into sessions?

Six sessions of about two hours, matching the brief's 12-hour guide. Each one ends with something
that works on the live URL, a few commits, and that day's docs updated.

| # | Session | Goals | Finished when |
|---|---------|-------|---------------|
| 1 | Repository, database migrations, sign-in and roles, first deployment | 1 | Both roles can sign in on the live URL, and a member calling a manager-only endpoint gets a 403 |
| 2 | Projects, membership, archive and restore; creating and editing tasks, with history recorded from the first write | 2, 3, 9 (recording) | A member sees only their own projects, and every task edit has a history entry |
| 3 | Timeline view and comments, blocking tasks, delete, lifecycle rules | 3, 4, 9 | Every illegal move is refused by the server with a reason, and the buttons show only legal moves |
| 4 | Assignment, removal from a project, "My tasks", the all-tasks list with search, filters, sorting and paging | 5, 6 | Removing someone unassigns them and the timeline shows it; filters run on the server |
| 5 | Bulk actions, CSV export, overdue alerts | 7, 10 | A mixed batch reports a result per task; a dismissed alert returns after a due date change |
| 6 | Dashboard, demo data, final check of all ten goals, submission docs | 8 | Every goal is checked on the live URL using both demo accounts |

## What order did you build in, and why that order?

The order follows what depends on what:

1. **Deployment comes first**, while the app is tiny. Hosting problems are easier to find then than on
   the last day.
2. **Roles and membership come before tasks**, because every later query has to ask "can this person
   see this project?".
3. **History starts with the first task write.** Adding it later would mean revisiting every edit, and
   earlier changes would be missing from the timeline.
4. **Lifecycle rules come before bulk actions.** A bulk action calls the same single-task function
   once per task, so the rules exist in only one place.
5. **The filtered list comes before CSV export.** The export is the same query without paging.
6. **The dashboard is last**, because it only reads what the other features produce.

### Tests to write along the way

Tests cover the rules a reviewer is most likely to try, and run against a real Postgres database:

- every allowed and refused status move, including unblocking to the original status
- a task with an unfinished blocker cannot move to Done
- members are refused manager actions and cannot see other projects' tasks
- removing a member unassigns them and records it
- a bulk action with some legal and some illegal tasks
- a dismissed alert returns when the due date changes, including when it changes away and back
- history rows cannot be updated or deleted

## What did you estimate versus what it actually took?

The actual times come from message and commit times. Each session runs from the end of the previous one until its
result was checked on the live site, so it includes waiting for deployments. All times are rounded.

| Session | Work | Estimate (h) | Actual (h) | Why it differed |
|---|------|------|------|------|
| Before | Reading the brief, choosing the stack, plan and table design | not estimated | 0.5 | Left out of the original estimate |
| 1 | Setup and deployment 1.0, sign-in and roles 1.0 | 2.0 | 2.0 | The code was quick. Creating the Neon and Render accounts and the first deployment took most of the time |
| 2 | Projects and members 1.25, task create and edit with history 0.75 | 2.0 | 0.9 | Built with AI while the first deployment was being set up. Most of this was finding out that pushes did not deploy by themselves |
| 3 | Timeline and comments 0.75, blockers, delete and lifecycle 1.25 | 2.0 | 0.2 | Already built while session 2 waited to be deployed, so only the check remained |
| 4 | Assignment and My tasks 0.75, list and filters 1.25 | 2.0 | 0.3 | The visibility rule and history from session 2 were reused |
| 5 | Bulk actions 1.0, CSV 0.25, alerts 0.75 | 2.0 | 0.2 | Bulk actions reuse the single-task rules, and the CSV file and alerts reuse the list's query |
| 6 | Dashboard 1.0, demo data 0.25, final check and docs 0.75 | 2.0 | 1.0 | Demo data needed more care than planned, because history cannot be corrected later |
| After | Six bug fixes, cycle detection, search by key, new interface | not planned | 1.3 | Added once all ten goals were done |
| | **Total** | **12.0** | **6.4** | |

The estimate assumed writing the code by hand. With AI writing the first draft, the time went to setup, deployment
and checking instead.

## What did you cut when you ran short?

Nothing in the plan was cut. All ten goals are built, and so are the three things below, which were to be
given up first if time ran short:

1. Visual polish beyond clean and readable
2. The managers' view of deleted tasks (their history is still kept in the database)
3. Tests for anything outside the list above

None of the stretch ideas were planned. Cycle detection was added after all ten goals were done.
