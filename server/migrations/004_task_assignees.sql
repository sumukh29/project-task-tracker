CREATE TABLE task_assignees (
  task_id     int NOT NULL,
  user_id     int NOT NULL,
  -- Copied from the task, so that the keys below only accept members of its project.
  project_id  int NOT NULL,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (task_id, user_id),
  FOREIGN KEY (task_id, project_id) REFERENCES tasks (id, project_id),
  -- No ON DELETE CASCADE, on purpose: the database refuses to remove a member who still has
  -- tasks. The app must unassign them first, which is where it writes the history.
  CONSTRAINT assignee_is_project_member
    FOREIGN KEY (project_id, user_id) REFERENCES project_members (project_id, user_id)
);

CREATE INDEX task_assignees_user ON task_assignees (user_id);
