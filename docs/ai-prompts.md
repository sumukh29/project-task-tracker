# AI prompts

> **Assembled by Claude from the real conversation, 2026-12-22.** The quoted prompts are exact, spelling included.
> Gautam: check it, reword the rest, and add any prompts you used elsewhere.

The tool was Claude, in a project with a chat and a working thread. The prompts are short because the
brief carried the detail. Claude proposed the plan, tables and decisions, and wrote the code and tests.
Gautam chose the stack, confirmed the plan before any code, set up the hosting, and checked sessions 1
to 5 on the live site. Many of the messages in between were screenshots with no text.

## Planning

### Prompt

> suggest the overall workflow of the assignment

> the main features on which my assignment will be qualified are listed in readme.md those are 10 features which are must

> suggest options for the same

(The last one asked for stack options.)

### What you got

A proposed order of work, then a choice of stacks. Gautam picked React + Node/Express. Claude then drafted
the plan, the tables and the first nine decisions.

> satisfied with it whats next

### What you corrected

The second prompt was itself a correction: all ten goals are required, so none may be dropped. That became
the rule in [plan.md](plan.md).

## Building

### Prompt

> https://github.com/sumukh29/project-task-tracker.git

Sending the repository started the build. After that, each session followed the confirmed plan without a
new long prompt.

### What you got

Six sessions of code with tests, each pushed in several commits.

### What you corrected

- **The locking design was wrong the first time.** The confirmed table design locked only a task and its
  blockers when moving to Done. While building session 2, Claude found that task numbers, archiving and
  membership needed protection too, and changed it to one lock per project. See decision 10.
- **A test expected the wrong thing.** The CSV test wanted quote marks around the file name in the download
  header. Both forms are valid, so the test was fixed, not the code.

## Hosting

### Prompt

> where to find demo pwd

> the name fine for blueprint?

These came with screenshots of Neon and Render, asking which options to choose.

### What you got

Step-by-step answers, and the `render.yaml` file that sets up the service.

### What you corrected

- **The first `render.yaml` had no region.** Render would have put the server in Oregon, far from the
  database in Singapore, and a service's region cannot be changed later. It was fixed before the service
  was created (commit `2a87675`).
- **Claude said that each push would deploy by itself. It did not.** The live site was still running the old
  version. Each deployment has been started by hand in Render since, and the live version is checked
  after a push.
- **A database connection string was pasted into the chat.** It never reached the repository. The fix is to
  reset that password in Neon and update it in Render.

## Checking

### Prompt

> the alert pops up again as well when changing the date

This confirmed goal 10 on the live site. It came with a screenshot of a bulk change where one task succeeded
and one was refused.

### What you got

Confirmation that both features behave as the brief asks, and the start of session 6.

### What you corrected

- **Claude miscounted progress.** After session 4 it reported eight of ten features finished. It was seven, and
  the message was corrected.
- **The bulk report said "done" for each success.** That could be read as the status Done, so it now says
  "changed".

## Looking for bugs and extra features

### Prompt

> according to you which all additional feature can benefit this webpage, also detect any bugs we have as of now while making sure it does not override the 10 must have requirements mentioned in readme.md

### What you got

Claude read the code against the ten goals and tried the suspicious cases in a browser. It found six bugs in its own
earlier work and fixed them, with tests for the server ones.

### What you corrected

- **Saving an edit form could undo a colleague's change**, because the form sent every field. It now sends only
  the fields you changed.
- **A page could stay on "Loading…"** if you moved to another task while the first was still refreshing.
- **When a session ended, the pages only showed an error.** The sign-in page now appears.
- **The limit on failed sign-ins counted Render's proxies, not visitors.** On the live site the count restarted in
  the middle of one connection.
- **A person's number on the dashboard did not match the list it opened**, because the list included Done tasks.
- **Some impossible values gave "Something went wrong"**, such as the year 0. The message now explains it.

### Prompt

> out of all these optional features what all did we implemented?

> yes

### What you got

None had been built. Claude suggested cycle detection, search by task key and a drag-and-drop board, and
recommended only the first two. "yes" approved those two.

## Improving the look

### Prompt

> can we improve the ui? making it more professional and good for submitting for a take home assignment of a company hiring process

### What you got

A restyle of every page with plain CSS and a few small components in `web/src/ui/`: a side menu, status and
priority labels, a two-column task page and readable dates. No server code changed.

### What you corrected

- Claude's first version cut off the "Sort by" choices and wrapped names in the menu. Both showed up in screenshots
  and were fixed before the change was pushed.
