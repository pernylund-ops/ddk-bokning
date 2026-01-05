-- Add end_time column
alter table public.bookings 
add column end_time time;

-- Migrate existing data: assume all existing bookings are 1 hour long
update public.bookings 
set end_time = booking_time + interval '1 hour'
where end_time is null;

-- Make end_time required after migration
alter table public.bookings 
alter column end_time set not null;
