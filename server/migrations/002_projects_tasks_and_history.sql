CREATE TYPE task_status AS ENUM ('backlog', 'in_progress', 'in_review', 'blocked', 'done');
-- Listed from least to most urgent, because Postgres sorts an enum in this order.
CREATE TYPE task_priority AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE event_type AS ENUM (
  'created', 'field_changed', 'assigned', 'unassigned',
  'blocker_added', 'blocker_removed', 'commented', 'deleted'
);

CREATE TABLE projects (
  id               int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  key              text NOT NULL CHECK (key ~ '^[A-Z][A-Z0-9]{1,5}$'),
  name             text NOT NULL CHECK (btrim(name) <> ''),
  description      text NOT NULL DEFAULT '',
  owner_id         int NOT NULL REFERENCES users (id),
  next_task_number int NOT NULL DEFAULT 1,
  archived_at      timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT projects_key_unique UNIQUE (key)
);

CREATE TABLE project_members (
  project_id int NOT NULL REFERENCES projects (id),
  user_id    int NOT NULL REFERENCES users (id),
  added_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, user_id)
);

CREATE TABLE tasks (
  id           int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  project_id   int NOT NULL REFERENCES projects (id),
  number       int NOT NULL,
  title        text NOT NULL CHECK (btrim(title) <> ''),
  description  text NOT NULL DEFAULT '',
  priority     task_priority NOT NULL DEFAULT 'medium',
  status       task_status NOT NULL DEFAULT 'backlog',
  blocked_from task_status CHECK (blocked_from IN ('in_progress', 'in_review')),
  due_date     date,
  completed_at timestamptz,
  created_by   int NOT NULL REFERENCES users (id),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  deleted_at   timestamptz,
  UNIQUE (project_id, number),
  CONSTRAINT blocked_from_only_when_blocked CHECK ((status = 'blocked') = (blocked_from IS NOT NULL)),
  CONSTRAINT completed_at_only_when_done CHECK ((status = 'done') = (completed_at IS NOT NULL))
);

CREATE INDEX tasks_due_date ON tasks (due_date);

CREATE TABLE task_events (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  task_id         int NOT NULL REFERENCES tasks (id),
  actor_id        int NOT NULL REFERENCES users (id),
  type            event_type NOT NULL,
  field           text,
  old_value       text,
  new_value       text,
  subject_user_id int REFERENCES users (id),
  subject_task_id int REFERENCES tasks (id),
  body            text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  -- Each kind of event carries its own details and no others.
  CHECK ((type = 'field_changed') = (field IS NOT NULL)),
  CHECK ((type IN ('assigned', 'unassigned')) = (subject_user_id IS NOT NULL)),
  CHECK ((type IN ('blocker_added', 'blocker_removed')) = (subject_task_id IS NOT NULL)),
  CHECK ((type = 'commented') = (body IS NOT NULL))
);

CREATE INDEX task_events_timeline ON task_events (task_id, id);

-- History can only be added to. This holds whatever the application code does.
CREATE FUNCTION refuse_history_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Task history cannot be changed or deleted';
END
$$;

CREATE TRIGGER task_events_no_change BEFORE UPDATE OR DELETE ON task_events
  FOR EACH ROW EXECUTE FUNCTION refuse_history_change();
CREATE TRIGGER task_events_no_truncate BEFORE TRUNCATE ON task_events
  FOR EACH STATEMENT EXECUTE FUNCTION refuse_history_change();
