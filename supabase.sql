-- Ejecutar en SQL Editor del proyecto Supabase dedicado. Se puede volver a ejecutar sin borrar datos.
begin;
create table if not exists public.alotucu_state (
  id integer primary key check(id=1),
  catalog jsonb not null,
  password_hash text not null,
  recovery_hash text not null,
  auth_version text not null
);
create table if not exists public.alotucu_orders (
  id uuid primary key,
  created_at timestamptz not null default now(),
  data jsonb not null
);
create table if not exists public.alotucu_login_attempts (
  id text primary key,
  attempts integer not null default 0,
  expires_at timestamptz not null
);
alter table public.alotucu_state enable row level security;
alter table public.alotucu_orders enable row level security;
alter table public.alotucu_login_attempts enable row level security;
revoke all on public.alotucu_state,public.alotucu_orders,public.alotucu_login_attempts from anon,authenticated;
grant all on public.alotucu_state,public.alotucu_orders,public.alotucu_login_attempts to service_role;

-- Numeración correlativa persistente. El UUID se conserva para las operaciones internas.
-- Bloqueo breve durante la migración para impedir pedidos con números duplicados.
lock table public.alotucu_orders in access exclusive mode;
create sequence if not exists public.alotucu_order_number_seq as bigint start with 1;
alter table public.alotucu_orders add column if not exists order_number bigint;
alter table public.alotucu_orders alter column order_number
  set default nextval('public.alotucu_order_number_seq'::regclass);
alter sequence public.alotucu_order_number_seq owned by public.alotucu_orders.order_number;
do $$
declare
  previous_max bigint;
  sequence_value bigint;
  existing record;
begin
  select coalesce(max(order_number), 0) into previous_max from public.alotucu_orders;
  select last_value into sequence_value from public.alotucu_order_number_seq;
  -- Nunca retroceder la secuencia, ni siquiera si se borraron pedidos.
  if previous_max >= sequence_value then
    perform setval('public.alotucu_order_number_seq', previous_max, true);
  end if;
  for existing in select id from public.alotucu_orders where order_number is null order by created_at, id
  loop
    update public.alotucu_orders
      set order_number = nextval('public.alotucu_order_number_seq')
      where id = existing.id;
  end loop;
end $$;
alter table public.alotucu_orders alter column order_number set not null;
create unique index if not exists alotucu_orders_order_number_uq on public.alotucu_orders(order_number);
revoke all on sequence public.alotucu_order_number_seq from anon, authenticated;
grant usage, select on sequence public.alotucu_order_number_seq to service_role;
commit;
