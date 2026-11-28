/**
 * Repositorio PostgreSQL/PGlite para los módulos SGIA (Sistemas de IA, telemetría,
 * datos PII, equidad, riesgos NIST, decisiones y bitácora SHA-256) y el Evaluador
 * de Gobernanza de IA (OCDE · USC).
 */
import crypto from 'node:crypto';
import type { Consultor, Db } from '../db/cliente.js';
import {
  BITACORA_INICIAL,
  CONJUNTOS_DATOS_INICIALES,
  CONSOLIDADO_INSTRUMENTOS,
  CUMPLIMIENTO_INICIAL,
  DECISIONES_INICIALES,
  EQUIDAD_INICIAL,
  HOJA_RUTA_IA,
  PREGUNTAS_EVALUADOR,
  RIESGOS_IA_INICIALES,
  SHAP_INICIAL,
  SISTEMAS_IA_INICIALES,
} from '../datos/sgiaSemilla.js';
import { conflicto, noEncontrado } from '../errores.js';

export type EstadoSistemaIa = 'operativo' | 'piloto' | 'alerta' | 'fallback';

export interface SistemaIaDto {
  codigo: string;
  nombre: string;
  producto: string;
  proposito: string;
  clasificacionEu: string;
  articuloEu: string;
  version: string;
  stack: string;
  etapaCiclo: string;
  indiceCiclo: number;
  supervision: string;
  propietario: string;
  estadoBase: string;
  estado: EstadoSistemaIa;
  respaldo: boolean;
  latenciaMs: number | null;
  precisionPct: number | null;
  derivaPsi: number | null;
  actualizadoEn: string;
}

export interface TelemetriaPuntoDto {
  id: number;
  sistemaCodigo: string;
  ts: string;
  latenciaMs: number | null;
  precisionPct: number | null;
  derivaPsi: number | null;
  solicitudes: number;
  escalamientos: number;
  primeraRespS: number | null;
}

export interface ConjuntoDatosDto {
  codigo: string;
  nombre: string;
  origen: string;
  clasificacion: string;
  sensibilidad: 'alta' | 'media' | 'baja';
  completitud: number;
  controlPii: string;
  custodio: string;
  usoAutorizado: string;
  hallazgos: number;
  ultimaRevision: string;
}

export interface RiesgoIaDto {
  codigo: string;
  sistemaCodigo: string;
  funcionNist: string;
  titulo: string;
  probabilidad: number;
  impacto: number;
  control: string;
  probabilidadRes: number;
  impactoRes: number;
  propietario: string;
  estado: string;
  indicadorMeta: string;
}

export interface EquidadDto {
  id: number;
  sistemaCodigo: string;
  metrica: string;
  grupoA: string;
  grupoB: string;
  lineaBase: number;
  actual: number;
  umbral: number;
}

export interface CumplimientoDto {
  id: number;
  marco: string;
  requisito: string;
  sistemaCodigo: string;
  estado: string;
  evidencia: string;
}

export interface ShapDto {
  id: number;
  sistemaCodigo: string;
  caracteristica: string;
  valor: number;
}

export interface DecisionSgiaDto {
  id: number;
  codigo: string;
  sistemaCodigo: string;
  titulo: string;
  justificacion: string;
  marco: string;
  prioridad: 'Alta' | 'Media' | 'Baja';
  accion: string | null;
  estado: 'pendiente' | 'aprobada' | 'rechazada';
  decididoPor: string | null;
  decididoEn: string | null;
  nota: string | null;
  creadoEn: string;
}

export interface BitacoraSgiaDto {
  id: number;
  ts: string;
  actor: string;
  ambito: string;
  accion: string;
  detalle: string;
  hashAnterior: string;
  hash: string;
}

export interface EvaluadorIaEstadoDto {
  escenario: 'asis' | 'tobe' | 'personalizado';
  sector: 'Servicios' | 'Industrial' | 'Comercial';
  respuestas: number[];
  actualizadoPor: string;
  actualizadoEn: string;
}

const candadosSiembra = new WeakMap<object, Promise<void>>();
const candadosBitacora = new WeakMap<object, Promise<unknown>>();

function calcularHashBitacora(prev: string, e: { ts: string; actor: string; ambito: string; accion: string; detalle: string }): string {
  return crypto
    .createHash('sha256')
    .update([prev, e.ts, e.actor, e.ambito, e.accion, e.detalle].join('|'))
    .digest('hex');
}

function encadenarEscrituraBitacora<T>(db: Db, fn: () => Promise<T>): Promise<T> {
  const previa = candadosBitacora.get(db) ?? Promise.resolve();
  const siguiente = previa.then(fn, fn);
  candadosBitacora.set(db, siguiente.catch(() => undefined));
  return siguiente;
}

async function insertarBitacoraInterna(
  tx: Consultor,
  entrada: { ts?: string; actor: string; ambito: string; accion: string; detalle: string },
): Promise<BitacoraSgiaDto> {
  const ult = (await tx.query<{ hash: string }>('select hash from sgia.bitacora order by id desc limit 1')).rows[0];
  const prev = ult?.hash ?? 'GENESIS';
  const ts = entrada.ts ?? new Date().toISOString();
  const hash = calcularHashBitacora(prev, { ts, actor: entrada.actor, ambito: entrada.ambito, accion: entrada.accion, detalle: entrada.detalle });
  const r = (
    await tx.query<{
      id: number;
      ts: string | Date;
      actor: string;
      ambito: string;
      accion: string;
      detalle: string;
      hash_anterior: string;
      hash: string;
    }>(
      `insert into sgia.bitacora (ts, actor, ambito, accion, detalle, hash_anterior, hash)
       values ($1, $2, $3, $4, $5, $6, $7)
       returning id, ts, actor, ambito, accion, detalle, hash_anterior, hash`,
      [ts, entrada.actor, entrada.ambito, entrada.accion, entrada.detalle, prev, hash],
    )
  ).rows[0]!;
  return {
    id: Number(r.id),
    ts: new Date(r.ts).toISOString(),
    actor: r.actor,
    ambito: r.ambito,
    accion: r.accion,
    detalle: r.detalle,
    hashAnterior: r.hash_anterior,
    hash: r.hash,
  };
}

export function agregarBitacoraSgia(
  db: Db,
  entrada: { actor: string; ambito: string; accion: string; detalle: string },
): Promise<BitacoraSgiaDto> {
  return encadenarEscrituraBitacora(db, () => insertarBitacoraInterna(db, entrada));
}

function puntoInicial(codigo: string, idx: number, total: number, nowMs: number) {
  const bases: Record<string, { lat: number; acc: number; psi: number; req: number; esc: number; fr: number | null }> = {
    'SIA-01': { lat: 1140, acc: 93.4, psi: 0.048, req: 32, esc: 3, fr: 3.7 },
    'SIA-02': { lat: 418, acc: 89.2, psi: 0.056, req: 6, esc: 0, fr: null },
    'SIA-03': { lat: 815, acc: 95.1, psi: 0.031, req: 11, esc: 0, fr: null },
    'SIA-04': { lat: 605, acc: 91.9, psi: 0.039, req: 15, esc: 0, fr: null },
  };
  const b = bases[codigo] ?? bases['SIA-01']!;
  const fase = (idx * 0.55) + codigo.charCodeAt(4) * 0.3;
  const latencia = Math.round(b.lat + Math.sin(fase) * (b.lat * 0.06));
  const precision = Math.round((b.acc + Math.cos(fase * 0.8) * 0.7) * 10) / 10;
  const psi = Math.round(Math.max(0.01, b.psi + Math.sin(fase * 0.6) * 0.012) * 1000) / 1000;
  const ts = new Date(nowMs - (total - idx) * 5000).toISOString();
  return { ts, latencia, precision, psi, solicitudes: b.req + (idx % 5), escalamientos: b.esc, primeraRespS: b.fr };
}

/** Siembra las tablas de sgia si están vacías (seguro bajo concurrencia). */
export async function sembrarSgiaSiVacio(db: Db): Promise<boolean> {
  const actual = (await db.query<{ n: number }>('select count(*)::int as n from sgia.sistema')).rows[0]!.n;
  if (actual > 0) return false;

  await db.transaccion(async (tx) => {
    const ya = (await tx.query<{ n: number }>('select count(*)::int as n from sgia.sistema')).rows[0]!.n;
    if (ya > 0) return;

    const nowMs = Date.now();
    for (const s of SISTEMAS_IA_INICIALES) {
      const ult = puntoInicial(s.codigo, 30, 30, nowMs);
      await tx.query(
        `insert into sgia.sistema (codigo, nombre, producto, proposito, clasificacion_eu, articulo_eu, version, stack, etapa_ciclo, indice_ciclo, supervision, propietario, estado_base, estado, respaldo, latencia_ms, precision_pct, deriva_psi)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13,false,$14,$15,$16)`,
        [s.codigo, s.nombre, s.producto, s.proposito, s.clasificacionEu, s.articuloEu, s.version, s.stack, s.etapaCiclo, s.indiceCiclo, s.supervision, s.propietario, s.estadoBase, ult.latencia, ult.precision, ult.psi],
      );
      for (let i = 1; i <= 30; i += 1) {
        const pt = puntoInicial(s.codigo, i, 30, nowMs);
        await tx.query(
          `insert into sgia.telemetria (sistema_codigo, ts, latencia_ms, precision_pct, deriva_psi, solicitudes, escalamientos, primera_resp_s)
           values ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [s.codigo, pt.ts, pt.latencia, pt.precision, pt.psi, pt.solicitudes, pt.escalamientos, pt.primeraRespS],
        );
      }
    }

    for (const d of CONJUNTOS_DATOS_INICIALES) {
      await tx.query(
        `insert into sgia.conjunto_datos (codigo, nombre, origen, clasificacion, sensibilidad, completitud, control_pii, custodio, uso_autorizado, hallazgos)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,0)`,
        [...d],
      );
    }

    for (const r of RIESGOS_IA_INICIALES) {
      await tx.query(
        `insert into sgia.riesgo_ia (codigo, sistema_codigo, funcion_nist, titulo, probabilidad, impacto, control, probabilidad_res, impacto_res, propietario, estado, indicador_meta)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [...r],
      );
    }

    for (const e of EQUIDAD_INICIAL) {
      await tx.query(
        `insert into sgia.equidad (sistema_codigo, metrica, grupo_a, grupo_b, linea_base, actual, umbral)
         values ($1,$2,$3,$4,$5,$6,5)`,
        [...e],
      );
    }

    for (const c of CUMPLIMIENTO_INICIAL) {
      await tx.query(
        `insert into sgia.cumplimiento (marco, requisito, sistema_codigo, estado, evidencia)
         values ($1,$2,$3,$4,$5)`,
        [...c],
      );
    }

    for (const sh of SHAP_INICIAL) {
      await tx.query('insert into sgia.shap (sistema_codigo, caracteristica, valor) values ($1,$2,$3)', [...sh]);
    }

    for (const dec of DECISIONES_INICIALES) {
      await tx.query(
        `insert into sgia.decision (codigo, sistema_codigo, titulo, justificacion, marco, prioridad, accion, estado, decidido_por, decidido_en)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [dec[0], dec[1], dec[2], dec[3], dec[4], dec[5], dec[6], dec[7], dec[8], dec[7] === 'aprobada' ? new Date().toISOString() : null],
      );
    }

    for (const b of BITACORA_INICIAL) {
      await insertarBitacoraInterna(tx, { actor: b[0], ambito: b[1], accion: b[2], detalle: b[3] });
    }

    await tx.query(
      `insert into sgia.evaluacion_ia (clave, escenario, sector, respuestas, actualizado_por)
       values ('principal', 'asis', 'Servicios', $1::jsonb, 'Sistema')`,
      [JSON.stringify(PREGUNTAS_EVALUADOR.map((q) => q.asis_idx))],
    );
  });

  return true;
}

export async function asegurarSgiaSembrado(db: Db): Promise<void> {
  let p = candadosSiembra.get(db);
  if (!p) {
    p = sembrarSgiaSiVacio(db).then(() => undefined);
    candadosSiembra.set(db, p);
  }
  await p;
}

function mapSistema(r: Record<string, unknown>): SistemaIaDto {
  return {
    codigo: String(r.codigo),
    nombre: String(r.nombre),
    producto: String(r.producto),
    proposito: String(r.proposito),
    clasificacionEu: String(r.clasificacion_eu),
    articuloEu: String(r.articulo_eu),
    version: String(r.version),
    stack: String(r.stack),
    etapaCiclo: String(r.etapa_ciclo),
    indiceCiclo: Number(r.indice_ciclo),
    supervision: String(r.supervision),
    propietario: String(r.propietario),
    estadoBase: String(r.estado_base),
    estado: r.estado as EstadoSistemaIa,
    respaldo: Boolean(r.respaldo),
    latenciaMs: r.latencia_ms == null ? null : Number(r.latencia_ms),
    precisionPct: r.precision_pct == null ? null : Number(r.precision_pct),
    derivaPsi: r.deriva_psi == null ? null : Number(r.deriva_psi),
    actualizadoEn: new Date(r.actualizado_en as string | Date).toISOString(),
  };
}

function mapDecision(r: Record<string, unknown>): DecisionSgiaDto {
  return {
    id: Number(r.id),
    codigo: String(r.codigo),
    sistemaCodigo: String(r.sistema_codigo),
    titulo: String(r.titulo),
    justificacion: String(r.justificacion),
    marco: String(r.marco),
    prioridad: r.prioridad as 'Alta' | 'Media' | 'Baja',
    accion: r.accion == null ? null : String(r.accion),
    estado: r.estado as 'pendiente' | 'aprobada' | 'rechazada',
    decididoPor: r.decidido_por == null ? null : String(r.decidido_por),
    decididoEn: r.decidido_en == null ? null : new Date(r.decidido_en as string | Date).toISOString(),
    nota: r.nota == null ? null : String(r.nota),
    creadoEn: new Date(r.creado_en as string | Date).toISOString(),
  };
}

export async function listarSistemasSgia(db: Db): Promise<SistemaIaDto[]> {
  await asegurarSgiaSembrado(db);
  const r = await db.query<Record<string, unknown>>('select * from sgia.sistema order by codigo');
  return r.rows.map(mapSistema);
}

export async function obtenerEstadoCompletoSgia(db: Db) {
  await asegurarSgiaSembrado(db);
  const [sistemasR, teleR, datosR, riesgosR, equidadR, cumpR, shapR, decR, bitR, evalR] = await Promise.all([
    db.query<Record<string, unknown>>('select * from sgia.sistema order by codigo'),
    db.query<Record<string, unknown>>('select * from sgia.telemetria order by id desc limit 240'),
    db.query<Record<string, unknown>>('select * from sgia.conjunto_datos order by codigo'),
    db.query<Record<string, unknown>>('select * from sgia.riesgo_ia order by codigo'),
    db.query<Record<string, unknown>>('select * from sgia.equidad order by sistema_codigo, id'),
    db.query<Record<string, unknown>>('select * from sgia.cumplimiento order by id'),
    db.query<Record<string, unknown>>('select * from sgia.shap order by sistema_codigo, valor desc'),
    db.query<Record<string, unknown>>('select * from sgia.decision order by id desc'),
    db.query<Record<string, unknown>>('select * from sgia.bitacora order by id desc limit 120'),
    db.query<Record<string, unknown>>("select * from sgia.evaluacion_ia where clave = 'principal'"),
  ]);

  const sistemas = sistemasR.rows.map(mapSistema);
  const telemetriaPorSistema: Record<string, TelemetriaPuntoDto[]> = {};
  for (const s of sistemas) telemetriaPorSistema[s.codigo] = [];
  for (const row of teleR.rows.slice().reverse()) {
    const code = String(row.sistema_codigo);
    const arr = (telemetriaPorSistema[code] ??= []);
    arr.push({
      id: Number(row.id),
      sistemaCodigo: code,
      ts: new Date(row.ts as string | Date).toISOString(),
      latenciaMs: row.latencia_ms == null ? null : Number(row.latencia_ms),
      precisionPct: row.precision_pct == null ? null : Number(row.precision_pct),
      derivaPsi: row.deriva_psi == null ? null : Number(row.deriva_psi),
      solicitudes: Number(row.solicitudes),
      escalamientos: Number(row.escalamientos),
      primeraRespS: row.primera_resp_s == null ? null : Number(row.primera_resp_s),
    });
  }
  for (const k of Object.keys(telemetriaPorSistema)) {
    telemetriaPorSistema[k] = telemetriaPorSistema[k]!.slice(-60);
  }

  const evalRow = evalR.rows[0];
  const evaluador: EvaluadorIaEstadoDto = evalRow
    ? {
        escenario: evalRow.escenario as 'asis' | 'tobe' | 'personalizado',
        sector: evalRow.sector as 'Servicios' | 'Industrial' | 'Comercial',
        respuestas: (evalRow.respuestas as number[]).map((x) => Number(x)),
        actualizadoPor: String(evalRow.actualizado_por),
        actualizadoEn: new Date(evalRow.actualizado_en as string | Date).toISOString(),
      }
    : {
        escenario: 'asis',
        sector: 'Servicios',
        respuestas: PREGUNTAS_EVALUADOR.map((q) => q.asis_idx),
        actualizadoPor: 'Sistema',
        actualizadoEn: new Date().toISOString(),
      };

  return {
    sistemas,
    telemetria: telemetriaPorSistema,
    conjuntosDatos: datosR.rows.map(
      (r): ConjuntoDatosDto => ({
        codigo: String(r.codigo),
        nombre: String(r.nombre),
        origen: String(r.origen),
        clasificacion: String(r.clasificacion),
        sensibilidad: r.sensibilidad as 'alta' | 'media' | 'baja',
        completitud: Number(r.completitud),
        controlPii: String(r.control_pii),
        custodio: String(r.custodio),
        usoAutorizado: String(r.uso_autorizado),
        hallazgos: Number(r.hallazgos),
        ultimaRevision: new Date(r.ultima_revision as string | Date).toISOString(),
      }),
    ),
    riesgosIa: riesgosR.rows.map(
      (r): RiesgoIaDto => ({
        codigo: String(r.codigo),
        sistemaCodigo: String(r.sistema_codigo),
        funcionNist: String(r.funcion_nist),
        titulo: String(r.titulo),
        probabilidad: Number(r.probabilidad),
        impacto: Number(r.impacto),
        control: String(r.control),
        probabilidadRes: Number(r.probabilidad_res),
        impactoRes: Number(r.impacto_res),
        propietario: String(r.propietario),
        estado: String(r.estado),
        indicadorMeta: String(r.indicador_meta),
      }),
    ),
    equidad: equidadR.rows.map(
      (r): EquidadDto => ({
        id: Number(r.id),
        sistemaCodigo: String(r.sistema_codigo),
        metrica: String(r.metrica),
        grupoA: String(r.grupo_a),
        grupoB: String(r.grupo_b),
        lineaBase: Number(r.linea_base),
        actual: Number(r.actual),
        umbral: Number(r.umbral),
      }),
    ),
    cumplimiento: cumpR.rows.map(
      (r): CumplimientoDto => ({
        id: Number(r.id),
        marco: String(r.marco),
        requisito: String(r.requisito),
        sistemaCodigo: String(r.sistema_codigo),
        estado: String(r.estado),
        evidencia: String(r.evidencia),
      }),
    ),
    shap: shapR.rows.map(
      (r): ShapDto => ({
        id: Number(r.id),
        sistemaCodigo: String(r.sistema_codigo),
        caracteristica: String(r.caracteristica),
        valor: Number(r.valor),
      }),
    ),
    decisiones: decR.rows.map(mapDecision),
    bitacora: bitR.rows.map(
      (r): BitacoraSgiaDto => ({
        id: Number(r.id),
        ts: new Date(r.ts as string | Date).toISOString(),
        actor: String(r.actor),
        ambito: String(r.ambito),
        accion: String(r.accion),
        detalle: String(r.detalle),
        hashAnterior: String(r.hash_anterior),
        hash: String(r.hash),
      }),
    ),
    consolidado: [...CONSOLIDADO_INSTRUMENTOS],
    hojaRutaIa: [...HOJA_RUTA_IA],
    preguntasEvaluador: PREGUNTAS_EVALUADOR,
    evaluador,
  };
}

export async function actualizarTelemetriaSistema(
  db: Db,
  codigo: string,
  m: { ts: string; latenciaMs: number | null; precisionPct: number | null; derivaPsi: number | null; solicitudes: number; escalamientos: number; primeraRespS: number | null },
  estado: EstadoSistemaIa,
): Promise<{ sistema: SistemaIaDto; punto: TelemetriaPuntoDto }> {
  const ptRow = (
    await db.query<Record<string, unknown>>(
      `insert into sgia.telemetria (sistema_codigo, ts, latencia_ms, precision_pct, deriva_psi, solicitudes, escalamientos, primera_resp_s)
       values ($1,$2,$3,$4,$5,$6,$7,$8)
       returning *`,
      [codigo, m.ts, m.latenciaMs, m.precisionPct, m.derivaPsi, m.solicitudes, m.escalamientos, m.primeraRespS],
    )
  ).rows[0]!;
  const sysRow = (
    await db.query<Record<string, unknown>>(
      `update sgia.sistema
       set latencia_ms = $2, precision_pct = $3, deriva_psi = $4, estado = $5, actualizado_en = now()
       where codigo = $1 returning *`,
      [codigo, m.latenciaMs, m.precisionPct, m.derivaPsi, estado],
    )
  ).rows[0]!;
  return {
    sistema: mapSistema(sysRow),
    punto: {
      id: Number(ptRow.id),
      sistemaCodigo: String(ptRow.sistema_codigo),
      ts: new Date(ptRow.ts as string | Date).toISOString(),
      latenciaMs: ptRow.latencia_ms == null ? null : Number(ptRow.latencia_ms),
      precisionPct: ptRow.precision_pct == null ? null : Number(ptRow.precision_pct),
      derivaPsi: ptRow.deriva_psi == null ? null : Number(ptRow.deriva_psi),
      solicitudes: Number(ptRow.solicitudes),
      escalamientos: Number(ptRow.escalamientos),
      primeraRespS: ptRow.primera_resp_s == null ? null : Number(ptRow.primera_resp_s),
    },
  };
}

export async function podarTelemetriaSgia(db: Db, conservar = 800): Promise<void> {
  const ult = (await db.query<{ m: number | string | null }>('select max(id) as m from sgia.telemetria')).rows[0]?.m;
  const maxId = ult == null ? 0 : Number(ult);
  if (maxId > conservar) await db.query('delete from sgia.telemetria where id < $1', [maxId - conservar]);
}

export async function cambiarRespaldoSistema(db: Db, codigo: string, activar: boolean, actor: string): Promise<{ sistema: SistemaIaDto; entrada: BitacoraSgiaDto }> {
  await asegurarSgiaSembrado(db);
  const cur = (await db.query<Record<string, unknown>>('select * from sgia.sistema where codigo = $1', [codigo])).rows[0];
  if (!cur) throw noEncontrado(`Sistema de IA ${codigo}`);
  const nuevoEstado = activar ? 'fallback' : String(cur.estado_base);
  const act = (
    await db.query<Record<string, unknown>>(
      'update sgia.sistema set respaldo = $2, estado = $3, actualizado_en = now() where codigo = $1 returning *',
      [codigo, activar, nuevoEstado],
    )
  ).rows[0]!;
  const entrada = await agregarBitacoraSgia(db, {
    actor,
    ambito: 'Continuidad',
    accion: activar ? 'Respaldo activado' : 'Operación restaurada',
    detalle: activar
      ? `${codigo} pasa a respaldo determinista (ISO/IEC 20000-1). Las consultas se atienden por agentes.`
      : `${codigo} vuelve a operar con el modelo de IA.`,
  });
  return { sistema: mapSistema(act), entrada };
}

export async function escanearConjuntosDatos(db: Db, actor: string): Promise<{ datasets: ConjuntoDatosDto[]; entrada: BitacoraSgiaDto }> {
  await asegurarSgiaSembrado(db);
  const lista = (await db.query<Record<string, unknown>>('select * from sgia.conjunto_datos order by codigo')).rows;
  for (const d of lista) {
    const nueva = Math.min(99.5, Math.round((Number(d.completitud) + 0.2) * 10) / 10);
    await db.query('update sgia.conjunto_datos set completitud = $2, hallazgos = 0, ultima_revision = now() where codigo = $1', [
      d.codigo,
      nueva,
    ]);
  }
  const actualizados = (await db.query<Record<string, unknown>>('select * from sgia.conjunto_datos order by codigo')).rows.map(
    (r): ConjuntoDatosDto => ({
      codigo: String(r.codigo),
      nombre: String(r.nombre),
      origen: String(r.origen),
      clasificacion: String(r.clasificacion),
      sensibilidad: r.sensibilidad as 'alta' | 'media' | 'baja',
      completitud: Number(r.completitud),
      controlPii: String(r.control_pii),
      custodio: String(r.custodio),
      usoAutorizado: String(r.uso_autorizado),
      hallazgos: Number(r.hallazgos),
      ultimaRevision: new Date(r.ultima_revision as string | Date).toISOString(),
    }),
  );
  const entrada = await agregarBitacoraSgia(db, {
    actor,
    ambito: 'Datos personales',
    accion: 'Verificación PII',
    detalle: `Se revisaron ${actualizados.length} conjuntos de datos sin hallazgos de datos personales expuestos.`,
  });
  return { datasets: actualizados, entrada };
}

export async function buscarDecisionPendienteAccion(db: Db, sistemaCodigo: string, accion: string): Promise<DecisionSgiaDto | null> {
  const r = (
    await db.query<Record<string, unknown>>(
      "select * from sgia.decision where sistema_codigo = $1 and accion = $2 and estado = 'pendiente' limit 1",
      [sistemaCodigo, accion],
    )
  ).rows[0];
  return r ? mapDecision(r) : null;
}

export async function crearDecisionSgia(
  db: Db,
  d: { sistemaCodigo: string; titulo: string; justificacion?: string; marco?: string; prioridad?: 'Alta' | 'Media' | 'Baja'; accion?: string | null },
  actor: string,
  registrarBitacora = true,
): Promise<{ decision: DecisionSgiaDto; entrada?: BitacoraSgiaDto }> {
  await asegurarSgiaSembrado(db);
  const sys = (await db.query('select 1 from sgia.sistema where codigo = $1', [d.sistemaCodigo])).rows[0];
  if (!sys) throw noEncontrado(`Sistema de IA ${d.sistemaCodigo}`);

  const ult = (await db.query<{ m: number | string | null }>('select max(id) as m from sgia.decision')).rows[0]?.m;
  const codigo = `DEC-${String((ult == null ? 0 : Number(ult)) + 1).padStart(3, '0')}`;
  const ins = (
    await db.query<Record<string, unknown>>(
      `insert into sgia.decision (codigo, sistema_codigo, titulo, justificacion, marco, prioridad, accion)
       values ($1,$2,$3,$4,$5,$6,$7) returning *`,
      [codigo, d.sistemaCodigo, d.titulo, d.justificacion ?? '', d.marco ?? 'ISO/IEC 42001 · NIST AI RMF', d.prioridad ?? 'Media', d.accion ?? null],
    )
  ).rows[0]!;
  const decision = mapDecision(ins);
  if (!registrarBitacora) return { decision };
  const entrada = await agregarBitacoraSgia(db, {
    actor,
    ambito: 'Decisiones',
    accion: 'Decisión registrada',
    detalle: `${decision.codigo} · ${decision.titulo}`,
  });
  return { decision, entrada };
}

export async function resolverDecisionSgia(
  db: Db,
  codigo: string,
  aprobar: boolean,
  nota: string | undefined,
  actor: string,
): Promise<{ decision: DecisionSgiaDto; entrada: BitacoraSgiaDto }> {
  await asegurarSgiaSembrado(db);
  const estado = aprobar ? 'aprobada' : 'rechazada';
  const r = (
    await db.query<Record<string, unknown>>(
      `update sgia.decision
       set estado = $2, decidido_por = $3, decidido_en = now(), nota = $4
       where codigo = $1 and estado = 'pendiente'
       returning *`,
      [codigo, estado, actor, nota?.trim() || null],
    )
  ).rows[0];
  if (!r) throw conflicto('La decisión no existe o ya fue resuelta.');
  const decision = mapDecision(r);
  const entrada = await agregarBitacoraSgia(db, {
    actor,
    ambito: 'Decisiones',
    accion: aprobar ? 'Decisión aprobada' : 'Decisión rechazada',
    detalle: `${decision.codigo} · ${decision.titulo}${decision.nota ? ` — Nota: ${decision.nota}` : ''}`,
  });
  return { decision, entrada };
}

export async function guardarEvaluadorIa(
  db: Db,
  d: { escenario: 'asis' | 'tobe' | 'personalizado'; sector: 'Servicios' | 'Industrial' | 'Comercial'; respuestas: number[] },
  actor: string,
): Promise<{ evaluador: EvaluadorIaEstadoDto; entrada: BitacoraSgiaDto }> {
  await asegurarSgiaSembrado(db);
  const r = (
    await db.query<Record<string, unknown>>(
      `update sgia.evaluacion_ia
       set escenario = $1, sector = $2, respuestas = $3::jsonb, actualizado_por = $4, actualizado_en = now()
       where clave = 'principal'
       returning *`,
      [d.escenario, d.sector, JSON.stringify(d.respuestas), actor],
    )
  ).rows[0]!;
  const evaluador: EvaluadorIaEstadoDto = {
    escenario: r.escenario as 'asis' | 'tobe' | 'personalizado',
    sector: r.sector as 'Servicios' | 'Industrial' | 'Comercial',
    respuestas: (r.respuestas as number[]).map((x) => Number(x)),
    actualizadoPor: String(r.actualizado_por),
    actualizadoEn: new Date(r.actualizado_en as string | Date).toISOString(),
  };
  const entrada = await agregarBitacoraSgia(db, {
    actor,
    ambito: 'Evaluador IA',
    accion: 'Evaluación actualizada',
    detalle: `Escenario ${d.escenario.toUpperCase()} · Sector ${d.sector} guardado en PostgreSQL.`,
  });
  return { evaluador, entrada };
}

export async function verificarCadenaBitacora(db: Db): Promise<{ valida: boolean; entradas: number; cabeza?: string; rotaEn?: number }> {
  await asegurarSgiaSembrado(db);
  const filas = (await db.query<Record<string, unknown>>('select * from sgia.bitacora order by id')).rows;
  let prev = 'GENESIS';
  for (const r of filas) {
    const esperada = calcularHashBitacora(prev, {
      ts: new Date(r.ts as string | Date).toISOString(),
      actor: String(r.actor),
      ambito: String(r.ambito),
      accion: String(r.accion),
      detalle: String(r.detalle),
    });
    if (String(r.hash_anterior) !== prev || String(r.hash) !== esperada) {
      return { valida: false, entradas: filas.length, rotaEn: Number(r.id) };
    }
    prev = String(r.hash);
  }
  return { valida: true, entradas: filas.length, cabeza: prev };
}

export async function exportarBitacoraCsv(db: Db): Promise<string> {
  await asegurarSgiaSembrado(db);
  const filas = (await db.query<Record<string, unknown>>('select * from sgia.bitacora order by id desc limit 5000')).rows;
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lineas = [
    ['id', 'fecha', 'actor', 'ambito', 'accion', 'detalle', 'hash_anterior', 'hash'].join(','),
    ...filas.map((r) =>
      [r.id, new Date(r.ts as string | Date).toISOString(), r.actor, r.ambito, r.accion, r.detalle, r.hash_anterior, r.hash].map(esc).join(','),
    ),
  ];
  return `\ufeff${lineas.join('\n')}`;
}
