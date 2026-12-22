-- Lets a foreign key check a task and its project together.
ALTER TABLE tasks ADD CONSTRAINT tasks_id_project_unique UNIQUE (id, project_id);

CREATE TABLE task_dependencies (
  task_id            int NOT NULL,
  blocked_by_task_id int NOT NULL,
  -- Copied from the task, so that both keys below force the two tasks into one project.
  project_id         int NOT NULL,
  PRIMARY KEY (task_id, blocked_by_task_id),
  FOREIGN KEY (task_id, project_id) REFERENCES tasks (id, project_id),
  FOREIGN KEY (blocked_by_task_id, project_id) REFERENCES tasks (id, project_id),
  CHECK (task_id <> blocked_by_task_id)
);

-- The same pair in either order counts as a duplicate, so two tasks cannot block each other.
CREATE UNIQUE INDEX task_dependencies_one_direction
  ON task_dependencies (least(task_id, blocked_by_task_id), greatest(task_id, blocked_by_task_id));

CREATE INDEX task_dependencies_blocker ON task_dependencies (blocked_by_task_id);
