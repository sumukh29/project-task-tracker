CREATE TYPE user_role AS ENUM ('manager', 'member');

CREATE TABLE users (
  id            int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         text NOT NULL,
  name          text NOT NULL CHECK (btrim(name) <> ''),
  password_hash text NOT NULL,
  role          user_role NOT NULL DEFAULT 'member',
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- "Asha@x.com" and "asha@x.com" are the same person.
CREATE UNIQUE INDEX users_email_key ON users (lower(email));

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id    int NOT NULL REFERENCES users (id),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
