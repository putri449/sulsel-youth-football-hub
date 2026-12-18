create table public.notification_email_outbox (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null unique references public.notifications(id) on delete cascade,
  recipient_account_id uuid not null,
  recipient_email text not null,
  subject text not null,
  body text not null,
  link text,
  status text not null default 'pending' check (status in ('pending','sending','sent','failed')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  provider_id text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index notification_email_outbox_pending_idx
  on public.notification_email_outbox (status, next_attempt_at);

alter table public.notification_email_outbox enable row level security;
revoke all on public.notification_email_outbox from public, anon, authenticated;
grant all on public.notification_email_outbox to service_role;

create or replace function public.enqueue_critical_notification_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
begin
  if new.kind not in ('safeguarding','privasi','koreksi','verifikasi','penugasan','wali','laporan','tagihan') then
    return new;
  end if;

  select lower(trim(p.email)) into v_email
  from public.persons p
  where p.account_id = new.recipient_account_id
    and p.email is not null
  limit 1;

  if v_email is null then
    return new;
  end if;

  insert into public.notification_email_outbox (
    notification_id,
    recipient_account_id,
    recipient_email,
    subject,
    body,
    link
  ) values (
    new.id,
    new.recipient_account_id,
    v_email,
    new.title,
    coalesce(new.body, new.title),
    new.link
  )
  on conflict (notification_id) do nothing;

  return new;
end
$$;

revoke all on function public.enqueue_critical_notification_email() from public, anon, authenticated;

drop trigger if exists notifications_enqueue_critical_email on public.notifications;
create trigger notifications_enqueue_critical_email
after insert on public.notifications
for each row execute function public.enqueue_critical_notification_email();
