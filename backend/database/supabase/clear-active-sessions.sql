-- Clear all active session IDs so users can log in fresh
-- Run this in Supabase SQL editor if all logins are blocked
-- (happens when activeSessionId column has stale values from testing)

-- First: ensure the column exists
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "activeSessionId" TEXT;

-- Then: clear all stale sessions
UPDATE "User" SET "activeSessionId" = NULL;

-- Verify
SELECT COUNT(*) AS total_users, COUNT("activeSessionId") AS users_with_active_session FROM "User";
