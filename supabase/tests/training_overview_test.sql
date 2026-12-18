begin;

create extension if not exists pgtap;

select plan(1);

select throws_ok(
  'select public.training_overview()',
  '42501',
  'Anda harus masuk terlebih dahulu.',
  'training_overview rejects unauthenticated callers'
);

select * from finish();
rollback;
