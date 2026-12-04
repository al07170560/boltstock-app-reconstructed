-- 10. Historial sin autor y reinicio de accesos
-- ---------------------------------------------------------------------------
-- Al eliminar la cuenta del dueño se eliminan también las cuentas del equipo.
-- Las mermas y los mantenimientos son historial operativo y deben sobrevivir:
-- antes la clave foránea era RESTRICT y NOT NULL, así que el borrado fallaba en
-- cuanto el dueño había registrado una merma. Ahora el registro se conserva y
-- queda sin autor.
--
-- La app ya tolera `registrado_por` desconocido y muestra "Usuario".
-- Idempotente: se puede volver a ejecutar sin error.
-- ---------------------------------------------------------------------------

alter table public.mermas
  alter column registrado_por drop not null;

alter table public.mermas
  drop constraint if exists mermas_registrado_por_fkey;

alter table public.mermas
  add constraint mermas_registrado_por_fkey
  foreign key (registrado_por) references public.perfiles (id)
  on delete set null on update cascade;

alter table public.mantenimientos
  alter column registrado_por drop not null;

alter table public.mantenimientos
  drop constraint if exists mantenimientos_registrado_por_fkey;

alter table public.mantenimientos
  add constraint mantenimientos_registrado_por_fkey
  foreign key (registrado_por) references public.perfiles (id)
  on delete set null on update cascade;

comment on column public.mermas.registrado_por is
  'Autor de la merma. Queda NULL si su cuenta se eliminó al reiniciar accesos.';
comment on column public.mantenimientos.registrado_por is
  'Autor del mantenimiento. Queda NULL si su cuenta se eliminó al reiniciar accesos.';

-- ---------------------------------------------------------------------------
-- Reinicio de accesos desde el APK
-- ---------------------------------------------------------------------------
-- Solo la cuenta dueña activa puede ejecutarla. Borra las cuentas de Auth de
-- toda la empresa (dueño, gerentes y trabajadores); los perfiles y las
-- credenciales PIN caen por las claves foráneas en cascada. El inventario, las
-- plantas, los pedidos, las mermas y los mantenimientos se conservan.
--
-- Después de esto no queda ningún perfil, así que el APK vuelve a ofrecer
-- "Crear cuenta" y el nuevo dueño se registra con correo y contraseña
-- (`fn_bootstrap_dueno`).
--
-- Se hace con SECURITY DEFINER (propietario postgres) porque borrar cuentas de
-- `auth.users` exige privilegios que el cliente nunca debe tener.
-- ---------------------------------------------------------------------------

create or replace function public.fn_reiniciar_accesos()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_perfil public.perfiles%rowtype;
  v_ids uuid[];
  v_total integer := 0;
begin
  if v_actor is null then
    raise exception 'Se requiere una sesión activa.'
      using errcode = '42501';
  end if;

  select * into v_perfil
    from public.perfiles
   where id = v_actor;

  if not found or not v_perfil.activo or v_perfil.rol <> 'owner' then
    raise exception 'Solo la cuenta dueña puede reiniciar los accesos.'
      using errcode = '42501';
  end if;

  select coalesce(array_agg(id), '{}'::uuid[])
    into v_ids
    from public.perfiles
   where empresa_id = v_perfil.empresa_id;

  v_total := coalesce(array_length(v_ids, 1), 0);

  -- Borrar las cuentas de Auth dispara el borrado en cascada de perfiles y
  -- credenciales. Las mermas y mantenimientos quedan con autor NULL.
  delete from auth.users where id = any (v_ids);

  return v_total;
end;
$$;

revoke all on function public.fn_reiniciar_accesos() from public;
revoke all on function public.fn_reiniciar_accesos() from anon;
grant execute on function public.fn_reiniciar_accesos() to authenticated;

comment on function public.fn_reiniciar_accesos() is
  'Elimina las cuentas de Auth de la empresa (dueño y equipo) y conserva el inventario y el historial. Solo la cuenta dueña activa puede ejecutarla.';
