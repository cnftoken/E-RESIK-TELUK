-- Better Auth user model compatibility.
-- This is part of the ordered migration chain executed by pnpm db:migrate.
ALTER TABLE users ADD COLUMN IF NOT EXISTS image TEXT;
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
