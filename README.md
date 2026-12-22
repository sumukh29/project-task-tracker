# Project task tracker

One internal tool for a services company to run its projects and tasks. The full brief is in
[docs/brief.md](docs/brief.md).

**What it does:** sign-in with manager and member roles, projects with members and
archiving, tasks with status rules and blocking tasks, and a timeline with comments that cannot be
edited or deleted. Tasks can be assigned to project members, and one list searches, filters and sorts
tasks across projects, changes many at once and exports to CSV. Overdue tasks raise alerts, and a
dashboard sums up the whole portfolio.

- `server/`: Express API. In production it also serves the browser app.
- `web/`: React browser app.
- `docs/`: [architecture](docs/architecture.md), [schema](docs/schema.md), [decisions](docs/decisions.md),
  [plan](docs/plan.md), [AI prompts](docs/ai-prompts.md)

## Running it locally

You need Node 22 or later and PostgreSQL.

```sh
createdb tracker
npm install
cp server/.env.example server/.env   # then fill in DATABASE_URL and DEMO_PASSWORD
npm run dev:server                   # creates the tables and demo data, then listens on 3000
npm run dev:web                      # in a second terminal; open the address it prints
```

The demo accounts are `manager@demo.test` and `member@demo.test`, using your `DEMO_PASSWORD`.

## Tests

The tests erase the database they use, so give them their own.

```sh
createdb tracker_test
TEST_DATABASE_URL=postgres://localhost/tracker_test npm test
```
