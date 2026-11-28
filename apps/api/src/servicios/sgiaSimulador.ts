/**
 * Generador de telemetría operativa en tiempo real para los sistemas de IA.
 * Reproduce latencia, precisión, deriva poblacional (PSI) y tráfico mediante un
 * proceso de reversión a la media con alertas automáticas al superar PSI 0,25.
 */
import type { Db } from '../db/cliente.js';
import {
  actualizarTelemetriaSistema,
  agregarBitacoraSgia,
  asegurarSgiaSembrado,
  buscarDecisionPendienteAccion,
  crearDecisionSgia,
  listarSistemasSgia,
  podarTelemetriaSgia,
  type EstadoSistemaIa,
  type SistemaIaDto,
} from '../repos/sgia.js';
import { emitirEventoSgia } from './sgiaEventos.js';

export const PSI_ADVERTENCIA = 0.1;
export const PSI_ALERTA = 0.25;

const BASE: Record<string, { lat: number; acc: number; psi: number; req: [number, number]; esc: number; fr: number | null }> = {
  'SIA-01': { lat: 1150, acc: 93.4, psi: 0.05, req: [20, 45], esc: 0.08, fr: 3.8 },
  'SIA-02': { lat: 420, acc: 89.2, psi: 0.06, req: [3, 10], esc: 0, fr: null },
  'SIA-03': { lat: 820, acc: 95.0, psi: 0.03, req: [6, 16], esc: 0, fr: null },
  'SIA-04': { lat: 610, acc: 91.8, psi: 0.04, req: [8, 22], esc: 0, fr: null },
};

const estadoVivo: Record<string, { lat: number; acc: number; psi: number }> = {};
const alertados: Record<string, boolean> = {};
let timer: NodeJS.Timeout | null = null;
let ejecutando = false;
let ciclos = 0;

const acotar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const redondear = (v: number, dec = 2) => Math.round(v * 10 ** dec) / 10 ** dec;
const enteroAzar = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
const gauss = () => {
  const u = 1 - Math.random();
  const v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

function paso(codigo: string, respaldo: boolean) {
  const b = BASE[codigo];
  if (!b) return null;
  const s = (estadoVivo[codigo] ??= { lat: b.lat, acc: b.acc, psi: b.psi });

  s.lat = acotar(s.lat + 0.25 * (b.lat - s.lat) + gauss() * b.lat * 0.06, b.lat * 0.5, b.lat * 3);
  s.acc = acotar(s.acc + 0.2 * (b.acc - s.acc) + gauss() * 0.35, 70, 99.5);
  s.psi = acotar(s.psi + 0.12 * (b.psi - s.psi) + gauss() * 0.008, 0.005, 0.6);

  const solicitudes = enteroAzar(...b.req);
  const precisionEfectiva = acotar(s.acc - Math.max(0, s.psi - PSI_ADVERTENCIA) * 22, 60, 99.5);

  if (respaldo) {
    return {
      latenciaMs: redondear(b.lat * 0.18, 0),
      precisionPct: null,
      derivaPsi: redondear(s.psi, 3),
      solicitudes,
      escalamientos: codigo === 'SIA-01' ? solicitudes : 0,
      primeraRespS: codigo === 'SIA-01' ? redondear(120 + Math.random() * 60, 1) : null,
    };
  }

  return {
    latenciaMs: redondear(s.lat, 0),
    precisionPct: redondear(precisionEfectiva, 1),
    derivaPsi: redondear(s.psi, 3),
    solicitudes,
    escalamientos: codigo === 'SIA-01' ? Math.round(solicitudes * (b.esc + Math.max(0, 93 - precisionEfectiva) * 0.012)) : 0,
    primeraRespS: codigo === 'SIA-01' ? redondear(acotar(b.fr! * (s.lat / b.lat) + gauss() * 0.25, 1.5, 15), 2) : null,
  };
}

function estadoOperativo(sys: SistemaIaDto, psi: number): EstadoSistemaIa {
  if (sys.respaldo) return 'fallback';
  if (psi > PSI_ALERTA) return 'alerta';
  return (sys.estadoBase === 'piloto' ? 'piloto' : 'operativo');
}

async function dispararAlertaDeriva(db: Db, sys: SistemaIaDto, psi: number): Promise<void> {
  const existente = await buscarDecisionPendienteAccion(db, sys.codigo, 'recalibrate');
  if (!existente) {
    const creada = await crearDecisionSgia(
      db,
      {
        sistemaCodigo: sys.codigo,
        titulo: `Recalibrar ${sys.nombre.toLowerCase()} por deriva de datos (PSI ${psi.toFixed(2)})`,
        justificacion: `El índice de estabilidad poblacional superó el umbral de ${PSI_ALERTA}. La precisión del modelo requiere recalibración.`,
        marco: 'NIST AI RMF · MEASURE / ISO/IEC 5338',
        prioridad: 'Alta',
        accion: 'recalibrate',
      },
      'Monitor PSI',
      false,
    );
    emitirEventoSgia('decision', creada.decision);
  }
  const entrada = await agregarBitacoraSgia(db, {
    actor: 'Monitor automático',
    ambito: 'Monitoreo',
    accion: 'Alerta de deriva',
    detalle: `${sys.codigo}: PSI ${psi.toFixed(3)} supera el umbral crítico de ${PSI_ALERTA}.`,
  });
  emitirEventoSgia('bitacora', entrada);
  emitirEventoSgia('alerta', { sistemaCodigo: sys.codigo, tipo: 'deriva', psi });
}

export async function ejecutarCicloTelemetria(db: Db): Promise<void> {
  if (ejecutando) return;
  ejecutando = true;
  try {
    await asegurarSgiaSembrado(db);
    const sistemas = await listarSistemasSgia(db);
    const ts = new Date().toISOString();
    const puntos = [];
    const actualizados: SistemaIaDto[] = [];

    for (const sys of sistemas) {
      const m = paso(sys.codigo, sys.respaldo);
      if (!m) continue;
      const estado = estadoOperativo(sys, m.derivaPsi ?? 0);
      const { sistema, punto } = await actualizarTelemetriaSistema(db, sys.codigo, { ts, ...m }, estado);
      puntos.push(punto);
      actualizados.push(sistema);

      if (!sys.respaldo && (m.derivaPsi ?? 0) > PSI_ALERTA && !alertados[sys.codigo]) {
        alertados[sys.codigo] = true;
        await dispararAlertaDeriva(db, sistema, m.derivaPsi ?? 0);
      } else if ((m.derivaPsi ?? 0) < 0.15) {
        alertados[sys.codigo] = false;
      }
    }

    emitirEventoSgia('telemetria', { ts, sistemas: actualizados, puntos });
    ciclos += 1;
    if (ciclos % 30 === 0) await podarTelemetriaSgia(db, 800);
  } catch (err) {
    console.error('[sgia-simulador]', err instanceof Error ? err.message : err);
  } finally {
    ejecutando = false;
  }
}

export function iniciarSimuladorSgia(db: Db, intervaloMs = 5000): void {
  detenerSimuladorSgia();
  void ejecutarCicloTelemetria(db);
  timer = setInterval(() => {
    void ejecutarCicloTelemetria(db);
  }, intervaloMs);
  timer.unref?.();
}

export function detenerSimuladorSgia(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

export function inyectarDerivaSgia(codigo: string): boolean {
  const b = BASE[codigo];
  if (!b) return false;
  const cur = (estadoVivo[codigo] ??= { lat: b.lat, acc: b.acc, psi: b.psi });
  cur.psi = 0.32;
  return true;
}

export function reiniciarDerivaSgia(codigo: string): void {
  const b = BASE[codigo];
  if (!b || !estadoVivo[codigo]) return;
  estadoVivo[codigo]!.psi = b.psi;
  estadoVivo[codigo]!.acc = b.acc;
  alertados[codigo] = false;
}
