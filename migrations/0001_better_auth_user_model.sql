-- Manual migration for the Better Auth user model.
-- Review the target database before applying. This file is intentionally not
-- wired into the Vercel build or deployment process.
ALTER TABLE users ADD COLUMN IF NOT EXISTS image TEXT;
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
