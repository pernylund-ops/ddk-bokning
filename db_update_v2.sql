-- Add new columns for Admin features
alter table public.bookings 
add column type text default 'user' check (type in ('user', 'course')),
add column title text;

-- Optional: Create an admin table if we want to manage admins in DB, 
-- but for simplicity we can just use Supabase Auth Users or a hardcoded check in RLS if simpler.
-- For now, let's rely on the built-in Supabase Auth owner/admin.
