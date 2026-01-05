-- Create the table for bookings
create table public.bookings (
  id uuid default gen_random_uuid() primary key,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  customer_name text not null,
  customer_email text not null,
  customer_phone text,
  booking_date date not null,
  booking_time time not null,
  participants int default 1,
  message text,
  status text default 'pending' check (status in ('pending', 'confirmed', 'cancelled'))
);

-- Enable Row Level Security (Security Policy)
alter table public.bookings enable row level security;

-- Create a policy that allows anyone to create a booking (Public Insert)
create policy "Enable insert for everyone" 
on public.bookings for insert 
with check (true);

-- Create a policy that allows reading only your own bookings (Optional/Advanced, mostly for Admin right now)
-- For now, let's allow public read for development/demo (Note: In production this should be restricted)
create policy "Enable read access for all" 
on public.bookings for select 
using (true);
