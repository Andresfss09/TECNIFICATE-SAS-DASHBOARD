-- =====================================================================
-- Migración 002: usuarios, sesiones e historial de cambios
--
-- Atiende tres brechas del diagnóstico de madurez:
--   C13 Protección de datos y seguridad de la información (riesgo 3)
--   C04 Gestión de cambios y despliegues (riesgo 3)
--   C17 Indicadores y medición del desempeño
-- C04 y C17 pertenecen al principio de Responsabilidad de ISO/IEC 38500,
-- el más bajo del caso: cada cambio queda atribuido a una persona.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Usuarios. Nunca se borran: se desactivan, para que el historial siga
-- diciendo quién hizo cada cambio.
-- ---------------------------------------------------------------------
create table usuario (
  id                  uuid primary key default gen_random_uuid(),
  -- Siempre en minúsculas: Ana@X.co y ana@x.co son la misma persona.
  correo              text not null,
  nombre              text not null,
  rol                 text not null,
  -- scrypt$N$r$p$sal$hash: nunca se guarda la contraseña.
  clave_hash          text not null,
  activo              boolean not null default true,
  -- true cuando el CIO asignó una contraseña temporal.
  debe_cambiar_clave  boolean not null default false,
  intentos_fallidos   smallint not null default 0,
  bloqueado_hasta     timestamptz,
  ultimo_acceso       timestamptz,
  creado_en           timestamptz not null default now(),
  actualizado_en      timestamptz not null default now(),
  constraint usuario_correo_formato check (correo ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' and correo = lower(correo)),
  constraint usuario_nombre_no_vacio check (length(trim(nombre)) > 0),
  constraint usuario_rol_valido check (rol in ('cio', 'gerente', 'analista')),
  constraint usuario_clave_formato check (clave_hash like 'scrypt$%'),
  constraint usuario_intentos_rango check (intentos_fallidos between 0 and 100),
  constraint usuario_correo_key unique (correo)
);

-- ---------------------------------------------------------------------
-- Sesiones abiertas. Se guarda el SHA-256 del token, no el token: quien
-- lea esta tabla no puede usar las sesiones.
-- ---------------------------------------------------------------------
create table sesion (
  token_hash  char(64) primary key,
  usuario_id  uuid not null references usuario (id) on delete cascade,
  creada_en   timestamptz not null,
  -- Se corre con cada uso (inactividad) sin pasar de vence_en.
  expira_en   timestamptz not null,
  -- Duración máxima de la sesión, use o no use.
  vence_en    timestamptz not null,
  ultimo_uso  timestamptz not null,
  ip          text not null default '',
  agente      text not null default '',
  constraint sesion_fechas check (creada_en <= expira_en and expira_en <= vence_en)
);
create index sesion_usuario_idx on sesion (usuario_id);
create index sesion_vence_idx on sesion (vence_en);

-- ---------------------------------------------------------------------
-- Historial de cambios y de eventos de seguridad.
--
-- Guarda copias del nombre del usuario y del tablero: el registro sigue
-- siendo legible aunque el tablero se borre. Por eso tablero_id no tiene
-- clave foránea.
-- ---------------------------------------------------------------------
create table auditoria (
  id              bigint generated always as identity primary key,
  ocurrido_en     timestamptz not null default now(),
  -- Sin acción en cascada: un usuario con historial no se puede borrar.
  usuario_id      uuid references usuario (id),
  usuario_nombre  text not null default '',
  usuario_rol     text,
  tablero_id      uuid,
  tablero_nombre  text,
  -- 'cambio' (datos de un tablero) o 'seguridad' (accesos y usuarios).
  tipo            text not null,
  -- Lo que se hizo, por ejemplo "PATCH /tableros/:tableroId/indicadores/:codigo" o "iniciar-sesion".
  operacion       text not null,
  resumen         text not null,
  -- Lista de {entidad, id, etiqueta, campo, antes, despues}.
  cambios         jsonb not null default '[]'::jsonb,
  -- Revisión del tablero después del cambio.
  revision        integer,
  ip              text not null default '',
  constraint auditoria_tipo_valido check (tipo in ('cambio', 'seguridad')),
  constraint auditoria_cambios_lista check (jsonb_typeof(cambios) = 'array')
);
create index auditoria_tablero_idx on auditoria (tablero_id, id desc);
create index auditoria_usuario_idx on auditoria (usuario_id, id desc);
create index auditoria_tipo_idx on auditoria (tipo, id desc);

-- El historial solo admite agregar filas: modificarlo o borrarlo falla,
-- también desde SQL directo. Así nadie puede ocultar lo que cambió.
create function auditoria_solo_insercion() returns trigger
language plpgsql as $$
begin
  raise exception 'El historial de cambios no se puede modificar ni borrar'
    using errcode = 'P0001', hint = 'auditoria_solo_insercion';
end;
$$;

create trigger auditoria_inmutable
  before update or delete on auditoria
  for each row execute function auditoria_solo_insercion();

create trigger auditoria_sin_vaciar
  before truncate on auditoria
  for each statement execute function auditoria_solo_insercion();
