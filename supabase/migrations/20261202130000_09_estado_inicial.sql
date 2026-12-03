-- Permite que el APK sepa si ya existe la cuenta inicial (dueño) sin exponer
-- datos de perfiles. Solo devuelve un booleano y es seguro para anon.
create or replace function public.fn_hay_perfiles()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.perfiles limit 1);
$$;

revoke all on function public.fn_hay_perfiles() from public;
grant execute on function public.fn_hay_perfiles() to anon, authenticated;
