-- =====================================================================
-- Migración 003: esquema SGIA (Sistemas de IA, telemetría SSE, datos,
-- equidad Fairlearn, riesgos NIST AI RMF, bitácora SHA-256 y Evaluador
-- de Gobernanza de IA OCDE · USC de 30 preguntas).
-- =====================================================================

create schema if not exists sgia;

create table sgia.sistema (
  codigo             text primary key,
  nombre             text not null,
  producto           text not null,
  proposito          text not null,
  clasificacion_eu   text not null,
  articulo_eu        text not null,
  version            text not null,
  stack              text not null,
  etapa_ciclo        text not null,
  indice_ciclo       integer not null,
  supervision        text not null,
  propietario        text not null,
  estado_base        text not null,
  estado             text not null,
  respaldo           boolean not null default false,
  latencia_ms        double precision,
  precision_pct      double precision,
  deriva_psi         double precision,
  actualizado_en     timestamptz not null default now(),
  constraint sgia_sistema_estado_chk check (estado in ('operativo', 'piloto', 'alerta', 'fallback')),
  constraint sgia_sistema_ciclo_chk check (indice_ciclo between 0 and 6)
);

create table sgia.telemetria (
  id                 bigint generated always as identity primary key,
  sistema_codigo     text not null references sgia.sistema (codigo) on delete cascade,
  ts                 timestamptz not null,
  latencia_ms        double precision,
  precision_pct      double precision,
  deriva_psi         double precision,
  solicitudes        integer not null default 0,
  escalamientos      integer not null default 0,
  primera_resp_s     double precision
);
create index sgia_telemetria_sistema_idx on sgia.telemetria (sistema_codigo, id desc);

create table sgia.conjunto_datos (
  codigo             text primary key,
  nombre             text not null,
  origen             text not null,
  clasificacion      text not null,
  sensibilidad       text not null,
  completitud        double precision not null,
  control_pii        text not null,
  custodio           text not null,
  uso_autorizado     text not null,
  hallazgos          integer not null default 0,
  ultima_revision    timestamptz not null default now(),
  constraint sgia_datos_sensibilidad_chk check (sensibilidad in ('alta', 'media', 'baja'))
);

create table sgia.riesgo_ia (
  codigo             text primary key,
  sistema_codigo     text not null,
  funcion_nist       text not null,
  titulo             text not null,
  probabilidad       integer not null,
  impacto            integer not null,
  control            text not null,
  probabilidad_res   integer not null,
  impacto_res        integer not null,
  propietario        text not null,
  estado             text not null,
  indicador_meta     text not null default '',
  constraint sgia_riesgo_inh_chk check (probabilidad between 1 and 5 and impacto between 1 and 5),
  constraint sgia_riesgo_res_chk check (probabilidad_res between 1 and 5 and impacto_res between 1 and 5)
);

create table sgia.equidad (
  id                 bigint generated always as identity primary key,
  sistema_codigo     text not null,
  metrica            text not null,
  grupo_a            text not null,
  grupo_b            text not null,
  linea_base         double precision not null,
  actual             double precision not null,
  umbral             double precision not null default 5
);

create table sgia.cumplimiento (
  id                 bigint generated always as identity primary key,
  marco              text not null,
  requisito          text not null,
  sistema_codigo     text not null,
  estado             text not null,
  evidencia          text not null
);

create table sgia.shap (
  id                 bigint generated always as identity primary key,
  sistema_codigo     text not null,
  caracteristica     text not null,
  valor              double precision not null
);

create table sgia.decision (
  id                 bigint generated always as identity primary key,
  codigo             text not null unique,
  sistema_codigo     text not null,
  titulo             text not null,
  justificacion      text not null default '',
  marco              text not null default '',
  prioridad          text not null default 'Media',
  accion             text,
  estado             text not null default 'pendiente',
  decidido_por       text,
  decidido_en        timestamptz,
  nota               text,
  creado_en          timestamptz not null default now(),
  constraint sgia_decision_estado_chk check (estado in ('pendiente', 'aprobada', 'rechazada')),
  constraint sgia_decision_prioridad_chk check (prioridad in ('Alta', 'Media', 'Baja'))
);

create table sgia.bitacora (
  id                 bigint generated always as identity primary key,
  ts                 timestamptz not null,
  actor              text not null,
  ambito             text not null,
  accion             text not null,
  detalle            text not null,
  hash_anterior      text not null,
  hash               text not null
);

create table sgia.evaluacion_ia (
  clave              text primary key,
  escenario          text not null default 'asis',
  sector             text not null default 'Servicios',
  respuestas         jsonb not null,
  actualizado_por    text not null default 'Sistema',
  actualizado_en     timestamptz not null default now(),
  constraint sgia_eval_sector_chk check (sector in ('Servicios', 'Industrial', 'Comercial')),
  constraint sgia_eval_escenario_chk check (escenario in ('asis', 'tobe', 'personalizado')),
  constraint sgia_eval_resp_chk check (jsonb_typeof(respuestas) = 'array' and jsonb_array_length(respuestas) = 30)
);
