-- =====================================================================
-- Tablero de gobierno de TI · TECNIFICATE S.A.S.
-- Migración 001: esquema inicial
--
-- Convenciones
--   * Nombres en español y en minúscula con guion bajo.
--   * Cada entidad hija tiene un id numérico propio y un código legible
--     (F1, I-04, C17) que es único dentro de su tablero.
--   * Las tablas de relación repiten tablero_id y usan claves foráneas
--     compuestas: así la base de datos impide que un indicador de un
--     tablero apunte a una acción de otro.
--   * Los rangos válidos (meses 1 a 36, niveles 0 a 5, puntajes 0 a 10…)
--     están en restricciones CHECK con nombre, para que la API pueda
--     traducir cada violación a un mensaje claro.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tablero: un espacio de trabajo con todos los datos de la empresa.
-- ---------------------------------------------------------------------
create table tablero (
  id               uuid primary key default gen_random_uuid(),
  nombre           text not null,
  descripcion      text not null default '',
  -- Mes 0 del plan, en formato AAAA-MM.
  inicio           char(7) not null,
  -- Mes actual del plan; null = se calcula con la fecha del sistema.
  mes_actual       smallint,
  horizonte        smallint not null default 36,
  version_formato  smallint not null default 2,
  -- Aumenta con cada cambio: sirve para el control de concurrencia optimista.
  revision         integer not null default 1,
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now(),
  constraint tablero_nombre_no_vacio check (length(trim(nombre)) > 0),
  constraint tablero_inicio_formato check (inicio ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  constraint tablero_horizonte_rango check (horizonte between 1 and 36),
  constraint tablero_mes_actual_rango check (mes_actual is null or mes_actual between 0 and horizonte)
);

-- ---------------------------------------------------------------------
-- Peso de cada perspectiva del BSC en el índice de cumplimiento.
-- ---------------------------------------------------------------------
create table perspectiva_peso (
  tablero_id   uuid not null references tablero (id) on delete cascade,
  perspectiva  char(1) not null,
  peso         double precision not null,
  primary key (tablero_id, perspectiva),
  constraint perspectiva_valida check (perspectiva in ('F', 'C', 'P', 'A')),
  constraint perspectiva_peso_rango check (peso between 0 and 100)
);

-- ---------------------------------------------------------------------
-- Modelo de madurez: 17 criterios en 8 dimensiones.
-- ---------------------------------------------------------------------
create table criterio (
  id                integer generated always as identity primary key,
  tablero_id        uuid not null references tablero (id) on delete cascade,
  codigo            varchar(12) not null,
  dimension         text not null,
  nombre            text not null,
  nivel_actual      double precision not null,
  nivel_meta        double precision not null,
  riesgo            smallint not null,
  principio_iso     char(3) not null,
  -- true si el vínculo con acciones es un supuesto del tablero y no del plan del equipo.
  vinculo_supuesto  boolean not null default false,
  evidencia         text not null default '',
  orden             smallint not null,
  unique (tablero_id, codigo),
  unique (tablero_id, id),
  constraint criterio_nivel_actual_rango check (nivel_actual between 0 and 5),
  constraint criterio_nivel_meta_rango check (nivel_meta between 0 and 5),
  constraint criterio_riesgo_rango check (riesgo between 1 and 3),
  constraint criterio_principio_iso check (principio_iso in ('RES', 'EST', 'ADQ', 'REN', 'CON', 'HUM'))
);

-- ---------------------------------------------------------------------
-- Plan de acción.
-- ---------------------------------------------------------------------
create table accion (
  id                      integer generated always as identity primary key,
  tablero_id              uuid not null references tablero (id) on delete cascade,
  codigo                  varchar(12) not null,
  nombre                  text not null,
  fase                    smallint not null,
  -- Criterio de madurez que la acción atiende según el plan del equipo.
  criterio_id             integer not null,
  responsable             text not null default '',
  lider                   text not null default '',
  inicio                  smallint not null,
  fin                     smallint not null,
  indicador_seguimiento   text not null default '',
  -- Avance real registrado al mes actual, en %; null = se usa el escenario.
  avance_real             double precision,
  orden                   smallint not null,
  unique (tablero_id, codigo),
  unique (tablero_id, id),
  foreign key (tablero_id, criterio_id) references criterio (tablero_id, id),
  constraint accion_nombre_no_vacio check (length(trim(nombre)) > 0),
  constraint accion_fase_rango check (fase between 1 and 4),
  constraint accion_inicio_rango check (inicio between 1 and 36),
  constraint accion_fin_rango check (fin between 1 and 36),
  constraint accion_fechas check (inicio <= fin),
  constraint accion_avance_real_rango check (avance_real is null or avance_real between 0 and 100)
);

-- Acciones que suben el nivel de cada criterio de madurez.
create table criterio_accion (
  tablero_id   uuid not null,
  criterio_id  integer not null,
  accion_id    integer not null,
  orden        smallint not null,
  primary key (criterio_id, accion_id),
  foreign key (tablero_id, criterio_id) references criterio (tablero_id, id) on delete cascade,
  foreign key (tablero_id, accion_id) references accion (tablero_id, id) on delete cascade
);

-- ---------------------------------------------------------------------
-- Balanced Scorecard de TI: 14 objetivos con su indicador.
-- ---------------------------------------------------------------------
create table indicador (
  id              integer generated always as identity primary key,
  tablero_id      uuid not null references tablero (id) on delete cascade,
  codigo          varchar(12) not null,
  perspectiva     char(1) not null,
  objetivo        text not null,
  indicador       text not null,
  formula         text not null default '',
  frecuencia      text not null default '',
  fuente          text not null default '',
  responsable     text not null default '',
  -- null = todavía no se ha medido.
  linea_base      double precision,
  -- null = meta por fijar.
  meta            double precision,
  plazo_meses     smallint not null,
  -- Sufijo con que se muestra el valor: ' %', ' h', ' de 5' o '' para una razón.
  unidad          text not null default '',
  decimales       smallint not null default 0,
  iniciativa      text not null default '',
  causa           text not null default '',
  -- 'bc': el valor se calcula con el beneficio/costo de los proyectos.
  calculo         text,
  -- Línea base de demostración para un indicador sin medir.
  sim_base        double precision,
  -- true: se muestra como variación frente a la línea base.
  sim_relativa    boolean not null default false,
  meta_texto      text,
  nota            text,
  texto_relativo  text,
  orden           smallint not null,
  unique (tablero_id, codigo),
  unique (tablero_id, id),
  constraint indicador_perspectiva check (perspectiva in ('F', 'C', 'P', 'A')),
  constraint indicador_plazo_rango check (plazo_meses between 1 and 36),
  constraint indicador_decimales_rango check (decimales between 0 and 3),
  constraint indicador_calculo check (calculo is null or calculo = 'bc'),
  constraint indicador_simulacion check (not sim_relativa or sim_base is not null)
);

-- Acciones que mueven cada indicador, con su peso relativo.
create table indicador_impulsor (
  tablero_id    uuid not null,
  indicador_id  integer not null,
  accion_id     integer not null,
  peso          double precision not null,
  orden         smallint not null,
  primary key (indicador_id, accion_id),
  foreign key (tablero_id, indicador_id) references indicador (tablero_id, id) on delete cascade,
  foreign key (tablero_id, accion_id) references accion (tablero_id, id) on delete cascade,
  constraint impulsor_peso_rango check (peso between 0 and 100)
);

-- Mediciones reales de los indicadores.
create table medicion (
  id             integer generated always as identity primary key,
  tablero_id     uuid not null,
  indicador_id   integer not null,
  mes            smallint not null,
  valor          double precision not null,
  nota           text not null default '',
  registrada_en  timestamptz not null default now(),
  -- Una sola medición por indicador y mes: registrar otra la reemplaza.
  unique (indicador_id, mes),
  foreign key (tablero_id, indicador_id) references indicador (tablero_id, id) on delete cascade,
  constraint medicion_mes_rango check (mes between 0 and 36)
);

-- ---------------------------------------------------------------------
-- Portafolio del PETI y método Cassidy.
-- ---------------------------------------------------------------------
create table objetivo_estrategico (
  id          integer generated always as identity primary key,
  tablero_id  uuid not null references tablero (id) on delete cascade,
  posicion    smallint not null,
  nombre      text not null,
  corto       text not null,
  peso        smallint not null,
  unique (tablero_id, posicion),
  unique (tablero_id, id),
  constraint objetivo_peso_rango check (peso between 1 and 10)
);

create table proyecto (
  id           integer generated always as identity primary key,
  tablero_id   uuid not null references tablero (id) on delete cascade,
  codigo       varchar(12) not null,
  nombre       text not null,
  corto        text not null,
  -- Dólares a 36 meses.
  costo        numeric(12, 2) not null,
  beneficio    numeric(12, 2) not null,
  inicio       smallint not null,
  fin          smallint not null,
  descripcion  text not null default '',
  orden        smallint not null,
  unique (tablero_id, codigo),
  unique (tablero_id, id),
  constraint proyecto_costo_no_negativo check (costo >= 0),
  constraint proyecto_beneficio_no_negativo check (beneficio >= 0),
  constraint proyecto_inicio_rango check (inicio between 1 and 36),
  constraint proyecto_fin_rango check (fin between 1 and 36),
  constraint proyecto_fechas check (inicio <= fin)
);

-- Impacto de cada proyecto en cada objetivo estratégico (0 a 10).
create table proyecto_impacto (
  tablero_id    uuid not null,
  proyecto_id   integer not null,
  objetivo_id   integer not null,
  impacto       smallint not null,
  primary key (proyecto_id, objetivo_id),
  foreign key (tablero_id, proyecto_id) references proyecto (tablero_id, id) on delete cascade,
  foreign key (tablero_id, objetivo_id) references objetivo_estrategico (tablero_id, id) on delete cascade,
  constraint impacto_rango check (impacto between 0 and 10)
);

-- ---------------------------------------------------------------------
-- Diagnóstico BSC: cada evaluación tiene 40 enunciados de 0 a 10.
-- ---------------------------------------------------------------------
create table evaluacion (
  id          integer generated always as identity primary key,
  tablero_id  uuid not null references tablero (id) on delete cascade,
  nombre      text not null,
  fecha       text not null default '',
  mes         smallint not null,
  creada_en   timestamptz not null default now(),
  -- Dos evaluaciones en el mismo mes harían ambigua la proyección.
  unique (tablero_id, mes),
  constraint evaluacion_mes_rango check (mes between 0 and 36),
  constraint evaluacion_fecha_formato check (fecha = '' or fecha ~ '^[0-9]{4}-[0-9]{2}(-[0-9]{2})?$')
);

create table evaluacion_puntaje (
  evaluacion_id  integer not null references evaluacion (id) on delete cascade,
  enunciado      smallint not null,
  puntaje        smallint not null,
  primary key (evaluacion_id, enunciado),
  constraint enunciado_rango check (enunciado between 1 and 40),
  constraint puntaje_rango check (puntaje between 0 and 10)
);

-- ---------------------------------------------------------------------
-- Riesgos del plan.
-- ---------------------------------------------------------------------
create table riesgo (
  id            integer generated always as identity primary key,
  tablero_id    uuid not null references tablero (id) on delete cascade,
  nombre        text not null,
  respuesta     text not null default '',
  probabilidad  smallint not null,
  impacto       smallint not null,
  orden         smallint not null,
  constraint riesgo_nombre_no_vacio check (length(trim(nombre)) > 0),
  constraint riesgo_probabilidad_rango check (probabilidad between 1 and 3),
  constraint riesgo_impacto_rango check (impacto between 1 and 3)
);

-- ---------------------------------------------------------------------
-- Parámetros del modelo (una fila por tablero).
-- ---------------------------------------------------------------------
create table parametros (
  tablero_id           uuid primary key references tablero (id) on delete cascade,
  umbral_normal        double precision not null,
  umbral_moderado      double precision not null,
  efecto_causal        double precision not null,
  objetivo_enunciado   smallint not null,
  simular_lineas_base  boolean not null,
  lente                text not null,
  exigencia_metas      double precision not null,
  -- Acción que mide las líneas base pendientes. No se puede borrar mientras lo sea.
  accion_medicion_id   integer,
  foreign key (tablero_id, accion_medicion_id) references accion (tablero_id, id),
  constraint umbral_moderado_rango check (umbral_moderado between 5 and 95),
  constraint umbral_normal_rango check (umbral_normal between umbral_moderado + 5 and 100),
  constraint efecto_causal_rango check (efecto_causal between 0 and 100),
  constraint objetivo_enunciado_rango check (objetivo_enunciado between 0 and 10),
  constraint lente_valida check (lente in ('ritmo', 'final')),
  constraint exigencia_metas_rango check (exigencia_metas between 10 and 300)
);

-- ---------------------------------------------------------------------
-- Escenarios guardados.
-- ---------------------------------------------------------------------
create table escenario (
  id               uuid primary key default gen_random_uuid(),
  tablero_id       uuid not null references tablero (id) on delete cascade,
  nombre           text not null,
  ritmo            double precision not null,
  retraso          smallint not null,
  efectividad      double precision not null,
  sobrecosto       double precision not null,
  financia_fase_1  boolean not null default true,
  financia_fase_2  boolean not null default true,
  financia_fase_3  boolean not null default true,
  financia_fase_4  boolean not null default true,
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now(),
  unique (tablero_id, id),
  unique (tablero_id, nombre),
  constraint escenario_nombre_no_vacio check (length(trim(nombre)) > 0),
  constraint escenario_ritmo_rango check (ritmo between 10 and 300),
  constraint escenario_retraso_rango check (retraso between 0 and 36),
  constraint escenario_efectividad_rango check (efectividad between 0 and 200),
  constraint escenario_sobrecosto_rango check (sobrecosto between 0 and 300)
);

-- Proyectos que el escenario deja sin financiar.
create table escenario_proyecto_excluido (
  tablero_id    uuid not null,
  escenario_id  uuid not null,
  proyecto_id   integer not null,
  primary key (escenario_id, proyecto_id),
  foreign key (tablero_id, escenario_id) references escenario (tablero_id, id) on delete cascade,
  foreign key (tablero_id, proyecto_id) references proyecto (tablero_id, id) on delete cascade
);

-- Índices de apoyo para las claves foráneas que no empiezan por tablero_id.
create index accion_criterio_idx on accion (tablero_id, criterio_id);
create index criterio_accion_accion_idx on criterio_accion (tablero_id, accion_id);
create index indicador_impulsor_accion_idx on indicador_impulsor (tablero_id, accion_id);
create index medicion_tablero_idx on medicion (tablero_id, indicador_id);
create index proyecto_impacto_objetivo_idx on proyecto_impacto (tablero_id, objetivo_id);
create index escenario_excluido_proyecto_idx on escenario_proyecto_excluido (tablero_id, proyecto_id);
create index parametros_accion_idx on parametros (tablero_id, accion_medicion_id);
create index riesgo_tablero_idx on riesgo (tablero_id);
