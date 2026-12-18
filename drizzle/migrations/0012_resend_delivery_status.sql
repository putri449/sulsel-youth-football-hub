alter table public.notification_email_outbox
  add column if not exists delivery_status text,
  add column if not exists delivery_updated_at timestamptz;

alter table public.notification_email_outbox
  drop constraint if exists notification_email_outbox_delivery_status_check;

alter table public.notification_email_outbox
  add constraint notification_email_outbox_delivery_status_check
  check (delivery_status is null or delivery_status in ('delivered','bounced','complained','delivery_delayed'));
