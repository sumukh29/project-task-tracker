-- One person hiding the overdue alert of one task. The alert itself is not stored: it is
-- worked out from the due date. Pointing at task_assignees means only someone assigned to
-- the task can dismiss its alert, and that unassigning them removes the dismissal.
CREATE TABLE alert_dismissals (
  task_id      int NOT NULL,
  user_id      int NOT NULL,
  dismissed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (task_id, user_id),
  CONSTRAINT dismissed_by_assignee
    FOREIGN KEY (task_id, user_id) REFERENCES task_assignees (task_id, user_id) ON DELETE CASCADE
);
