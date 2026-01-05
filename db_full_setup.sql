-- Full Setup Script (Runs safely even if table exists partially, or creates it if missing)

create table if not exists public.bookings (
  id uuid default gen_random_uuid() primary key,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  customer_name text not null,
  customer_email text not null,
  customer_phone text,
  booking_date date not null,
  booking_time time not null,
  participants int default 1,
  message text,
  status text default 'confirmed',
  type text default 'user', -- 'user' or 'course'
  title text -- Optional title for courses
);

-- Enable Row Level Security (Security Policy)
alter table public.bookings enable row level security;

-- Policies (Drop existing to avoid conflicts before recreating)
drop policy if exists "Enable insert for everyone" on public.bookings;
drop policy if exists "Enable read access for all" on public.bookings;
drop policy if exists "Enable delete for admin" on public.bookings;

-- Create a policy that allows anyone to create a booking
create policy "Enable insert for everyone" 
on public.bookings for insert 
with check (true);

-- Create a policy that allows reading (public schedule)
create policy "Enable read access for all" 
on public.bookings for select 
using (true);

-- Create a policy that allows deletion (Technically public for now until Auth is fully linked, or restrict to detailed setup later)
-- For simplicity in this demo stage, we allow delete to facilitate the Admin features we are building.
create policy "Enable delete for anyone" 
on public.bookings for delete 
using (true);
