# AI prompts

I used one AI tool, Claude, throughout this project. Claude drafted the plan, the database design, the code, the
tests and the documents in this folder. I chose the stack, confirmed the plan before any code was written, set up
the hosting, tested each stage on the live site and decided what to build next.

The prompts below are the ones I used, in order. I have corrected their spelling and wording for readability, and
their meaning is unchanged. Most are short because the brief already contained the detailed requirements. Some
messages were only screenshots of the live site, and those are described rather than quoted.

## 1. Planning the work

### Prompt

> Suggest an overall workflow for this assignment.

> The assignment will be assessed on the ten features listed in README.md. All ten are must-haves.

> Suggest suitable options for the technology stack.

> I am satisfied with the plan. What is the next step?

### Task briefs drafted by Claude

At the start, Claude turned the brief into task briefs for itself. These two shortened extracts shaped the planning:

> Draft a first version of the tables, relationships and constraints for docs/schema.md, including blockers,
> permanent history and overdue alert dismissals. Draft entries for docs/decisions.md on the gaps in the brief: how
> task deletion fits with history that may never be deleted (soft delete is one option), which status a reopened
> task returns to, and whether members can create and edit tasks. Give options and a recommendation for each.

> Build a thin first version of the tracker covering goals 1 and 2 in README.md: sign-in, roles and projects, with
> permissions enforced on the server. Work in small, meaningful steps, explain each part, and mark guesses.

### What you got

A proposed build order and four stack options, from which I chose React with Node/Express. Claude then drafted the
six-session plan, the table design and the first nine decisions, and tested the table rules on a temporary database.

### What you corrected

The first suggested workflow did not say that all ten goals were mandatory. I made that explicit, and it became the
fixed scope in [plan.md](plan.md).

## 2. Building the ten goals

### Prompt

> Here is the repository: https://github.com/sumukh29/project-task-tracker.git

This started the build. Each session then followed the confirmed plan, and I replied with screenshots of the live
site after testing it.

### What you got

Six sessions of working code with server tests, pushed in small commits.

### What you corrected

- **The first locking design was wrong.** The table design locked only a task and its blockers when moving to Done.
  Task numbers, archiving and membership needed the same protection, so it became one lock per project. See decision
  10 in [decisions.md](decisions.md).
- **A test checked the wrong thing.** The CSV test expected quote marks around the file name in the download header.
  Both forms are valid, so the test was corrected and the code was not.
- **The bulk report was ambiguous.** It said "done" for each success, which could be read as the status Done. It now
  says "changed".

## 3. Hosting

### Prompt

> Where do I find the demo password?

> Is this name suitable for the Blueprint?

I sent these with screenshots of the Neon and Render setup screens, to check which options to choose.

### What you got

Step-by-step guidance, and the `render.yaml` file that defines the service.

### What you corrected

- **The first `render.yaml` had no region.** The server would have run in Oregon, far from the database in Singapore,
  and the region cannot be changed later. This was fixed before the service was created (commit `2a87675`).
- **Claude said every push would deploy automatically, and it did not.** The live site was still on the old version.
  I now start each deployment in Render, and the live version is checked afterwards.

## 4. Checking the result against the brief

### Prompt

> The alert also reappears when the due date is changed.

> README goal 1 lists what members cannot do. In the app, a member can assign work to others, unassign a manager and
> edit tasks. Please recheck whether that matches the README.

> I added NOVA-10 as a blocking task for NOVA-11, and it was accepted.

### What you got

- Confirmation that a dismissed alert returns after a due date change, as goal 10 requires.
- A comparison of every permission with goal 1. The limits on members cover projects, membership and deleting
  tasks. The brief does not say who may edit or assign tasks, so that remains a documented choice (decision 4).
- An explanation that the NOVA-10 link was valid, because it forms a chain and not a loop.

### What you corrected

Claude reported eight of the ten goals as finished after session 4. The correct number was seven, and the report was
corrected.

## 5. Finding bugs and choosing extra features

### Prompt

> Which additional features would benefit this application? Also identify any existing bugs, and make sure nothing
> conflicts with the ten required goals in README.md.

> Which of the optional stretch ideas have we implemented?

### What you got

A review of the code against the ten goals, with the suspicious cases tried in a browser. It found six bugs. None of
the stretch ideas had been built, and Claude recommended cycle detection and search by task key. I approved those two
and left out the drag-and-drop board.

### What you corrected

All six bugs were in code Claude had written earlier:

- Saving an edit form could undo a colleague's change, because the form sent every field. It now sends only the
  fields that changed.
- A page could stay on "Loading…" after moving quickly to another task.
- When a session ended, pages showed only an error. The sign-in page now appears.
- The limit on failed sign-ins counted Render's proxies instead of visitors.
- A person's total on the dashboard did not match the list it opened, because the list included Done tasks.
- Impossible values, such as the year 0, gave an unhelpful error.

## 6. Interface and documents

### Prompt

> Improve the interface so that it looks more professional and suits a take-home assignment for a hiring process.

> Should the app sign people out automatically, or after a period of inactivity?

> Edit decisions.md in professional language, fill in the remaining gaps in the documents, and make the prompt log
> more professional.

### What you got

A restyle of every page in plain CSS with a few small components in `web/src/ui/`, and an edited set of documents.
Sessions stay at seven days, because the brief does not ask for an inactivity limit.

### What you corrected

The first version of the restyle cut off the "Sort by" options and wrapped names badly in the menu. Both were seen in
screenshots and fixed before the change was pushed.

## 7. Reviewing the submission

### Prompt

> Act as the company's evaluator. Using the repository, the live site and README.md, assess without bias whether this
> submission passes the take-home round, and list what needs improvement.

### What you got

A scored review based on a fresh clone and the live site. It rated the application highly, and the prompt log and git
history as the weakest parts.

### What you corrected

- An edit had removed several prompts from this file and left Claude's task briefs looking like my own prompts. The
  full log was restored.
- `SUBMISSION.md` gave project counts that no longer matched the live site, so the counts were removed.

## 8. Improvements after the review

### Prompt

> The review found that the tests do not run automatically on each push. How can I fix this?
> Suggest further security or ui improvements that I can commit.

### What you got

Tested edits with instructions, which I committed myself: a GitHub workflow that runs the tests on every push, menu
links that open the task lists on unfinished tasks, and three security headers with a test. Claude also wrote a study
guide to the code.

### What you corrected

Nothing in these changes had to be corrected. The new header test was first run without the headers, to confirm that
it fails when they are missing.
