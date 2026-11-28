/**
 * Cliente HTTP, tipos y suscripción SSE en tiempo real para los módulos unificados SGIA
 * (Sistemas de IA, telemetría operativa, catálogo PII, equidad, decisiones y bitácora SHA-256)
 * y el Evaluador de Gobernanza de IA (OCDE · USC).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { descargarConToken } from './archivos';
import { api, BASE, ORIGEN_API, tokenSesion } from './cliente';
import { useAvisos } from '../componentes/Avisos';

export type EstadoSistemaIa = 'operativo' | 'piloto' | 'alerta' | 'fallback';

export interface SistemaIa {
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

export interface TelemetriaPunto {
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

export interface ConjuntoDatos {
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

export interface RiesgoIa {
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

export interface EquidadMetrica {
  id: number;
  sistemaCodigo: string;
  metrica: string;
  grupoA: string;
  grupoB: string;
  lineaBase: number;
  actual: number;
  umbral: number;
}

export interface CumplimientoNorma {
  id: number;
  marco: string;
  requisito: string;
  sistemaCodigo: string;
  estado: string;
  evidencia: string;
}

export interface ShapVariable {
  id: number;
  sistemaCodigo: string;
  caracteristica: string;
  valor: number;
}

export interface DecisionSgia {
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

export interface BitacoraSgia {
  id: number;
  ts: string;
  actor: string;
  ambito: string;
  accion: string;
  detalle: string;
  hashAnterior: string;
  hash: string;
}

export interface InstrumentoConsolidado {
  key: string;
  framework: string;
  instrument: string;
  baseline: number;
  current: number;
  target: number;
}

export interface IniciativaHojaRutaIa {
  horizonte: string;
  codigo: string;
  iniciativa: string;
  marcos: string;
  preguntas: string;
  entregable: string;
  usd: number;
  responsable: string;
}

export type CategoriaEvaluador = 'NIS2_AI_Act' | 'ISO_27090_27091' | 'ISO_42001_42005' | 'ISO_23894' | 'CONPES_4144';
export type SectorEvaluador = 'Servicios' | 'Industrial' | 'Comercial';
export type EscenarioEvaluador = 'asis' | 'tobe' | 'personalizado';

export interface PreguntaEvaluador {
  id: number;
  cat_key: CategoriaEvaluador;
  cat_label: string;
  framework: string;
  iso_cross: string;
  text: string;
  options: [string, string, string, string];
  asis_idx: number;
  tobe_idx: number;
  evidencia_tecnificate: string;
  meta_tobe: string;
}

export interface EstadoEvaluador {
  escenario: EscenarioEvaluador;
  sector: SectorEvaluador;
  respuestas: number[];
  actualizadoPor: string;
  actualizadoEn: string;
}

export interface EstadoCompletoSgia {
  sistemas: SistemaIa[];
  telemetria: Record<string, TelemetriaPunto[]>;
  conjuntosDatos: ConjuntoDatos[];
  riesgosIa: RiesgoIa[];
  equidad: EquidadMetrica[];
  cumplimiento: CumplimientoNorma[];
  shap: ShapVariable[];
  decisiones: DecisionSgia[];
  bitacora: BitacoraSgia[];
  consolidado: InstrumentoConsolidado[];
  hojaRutaIa: IniciativaHojaRutaIa[];
  preguntasEvaluador: PreguntaEvaluador[];
  evaluador: EstadoEvaluador;
}

export const PESOS_SECTOR: Record<SectorEvaluador, Record<CategoriaEvaluador, number>> = {
  Servicios: { ISO_27090_27091: 0.2, ISO_23894: 0.25, NIS2_AI_Act: 0.35, ISO_42001_42005: 0.15, CONPES_4144: 0.05 },
  Industrial: { ISO_27090_27091: 0.3, ISO_23894: 0.12, NIS2_AI_Act: 0.28, ISO_42001_42005: 0.25, CONPES_4144: 0.05 },
  Comercial: { ISO_27090_27091: 0.22, ISO_23894: 0.18, NIS2_AI_Act: 0.32, ISO_42001_42005: 0.18, CONPES_4144: 0.1 },
};

export const CATEGORIAS_EVALUADOR: [CategoriaEvaluador, string, string][] = [
  ['NIS2_AI_Act', 'Regulación y cumplimiento', 'NIS2 · EU AI Act'],
  ['ISO_23894', 'IA explicable y riesgos', 'ISO/IEC 23894'],
  ['ISO_27090_27091', 'Ciberseguridad aplicada a IA', 'ISO/IEC 27090 · 27091'],
  ['ISO_42001_42005', 'Gestión y ciclo de vida', 'ISO/IEC 42001 · 42005'],
  ['CONPES_4144', 'Marco nacional', 'CONPES 4144'],
];

export const NIVELES_EVALUADOR: [number, string, string][] = [
  [20, 'Inicial', 'Gobernanza inexistente o ad hoc'],
  [40, 'Básico', 'Se reconocen necesidades; se inician políticas y roles'],
  [60, 'Intermedio', 'Procesos definidos y monitoreo parcial'],
  [80, 'Avanzado', 'Controles robustos y monitoreo proactivo'],
  [100, 'Óptimo', 'Gobernanza integrada y proactiva'],
];

const VALOR_OPCION = [0, 0.25, 0.5, 1] as const;

export function calcularEvaluadorIa(preguntas: PreguntaEvaluador[], respuestas: number[], sector: SectorEvaluador) {
  const w = PESOS_SECTOR[sector];
  const s: Record<CategoriaEvaluador, number> = { NIS2_AI_Act: 0, ISO_23894: 0, ISO_27090_27091: 0, ISO_42001_42005: 0, CONPES_4144: 0 };
  const c: Record<CategoriaEvaluador, number> = { NIS2_AI_Act: 0, ISO_23894: 0, ISO_27090_27091: 0, ISO_42001_42005: 0, CONPES_4144: 0 };
  const t: Record<CategoriaEvaluador, number> = { NIS2_AI_Act: 0, ISO_23894: 0, ISO_27090_27091: 0, ISO_42001_42005: 0, CONPES_4144: 0 };
  const b: Record<CategoriaEvaluador, number> = { NIS2_AI_Act: 0, ISO_23894: 0, ISO_27090_27091: 0, ISO_42001_42005: 0, CONPES_4144: 0 };
  let totalSimple = 0;
  const conteos: [number, number, number, number] = [0, 0, 0, 0];

  preguntas.forEach((q, i) => {
    const idx = Math.max(0, Math.min(3, Math.round(respuestas[i] ?? q.asis_idx)));
    const k = q.cat_key;
    s[k] += VALOR_OPCION[idx]!;
    t[k] += VALOR_OPCION[q.tobe_idx] ?? 1;
    b[k] += VALOR_OPCION[q.asis_idx] ?? 0;
    c[k] += 1;
    totalSimple += VALOR_OPCION[idx]!;
    conteos[idx]! += 1;
  });

  const actual: Record<CategoriaEvaluador, number> = { ...s };
  const meta: Record<CategoriaEvaluador, number> = { ...t };
  let global = 0;
  let globalMeta = 0;
  let globalBase = 0;
  for (const [k] of CATEGORIAS_EVALUADOR) {
    const n = c[k] || 1;
    actual[k] = (s[k] / n) * 100;
    meta[k] = (t[k] / n) * 100;
    const baseCat = (b[k] / n) * 100;
    global += actual[k] * w[k];
    globalMeta += meta[k] * w[k];
    globalBase += baseCat * w[k];
  }

  const nivel = NIVELES_EVALUADOR.find((l) => global <= l[0]) ?? NIVELES_EVALUADOR[4]!;
  const indiceNivel = NIVELES_EVALUADOR.indexOf(nivel) + 1;
  return {
    actual,
    meta,
    pesos: w,
    global,
    globalMeta,
    globalBase,
    simple: preguntas.length ? (totalSimple / preguntas.length) * 100 : 0,
    nivel,
    indiceNivel,
    conteos,
  };
}

export const KEY_SGIA = ['sgia', 'estado'] as const;

export function useEstadoSgia(habilitado = true) {
  return useQuery({
    queryKey: KEY_SGIA,
    enabled: habilitado,
    queryFn: () => api.get<EstadoCompletoSgia>('/sgia/estado'),
  });
}

export function useEventosSgia(habilitado = true) {
  const qc = useQueryClient();
  const avisar = useAvisos();
  const [estado, setEstado] = useState<'conectando' | 'en_vivo' | 'reconectando'>('conectando');
  const [ultimoPulso, setUltimoPulso] = useState<Date | null>(null);

  useEffect(() => {
    if (!habilitado || typeof EventSource === 'undefined') return;
    setEstado('conectando');
    const token = tokenSesion();
    const qs = token ? `?token=${encodeURIComponent(token)}` : '';
    const es = new EventSource(`${BASE}/sgia/eventos${qs}`);

    const marcarVivo = () => {
      setEstado('en_vivo');
      setUltimoPulso(new Date());
    };

    const alConectado = () => marcarVivo();
    const alPulso = () => marcarVivo();

    const alTelemetria = (ev: MessageEvent<string>) => {
      marcarVivo();
      try {
        const d = JSON.parse(ev.data) as { sistemas: SistemaIa[]; puntos: TelemetriaPunto[] };
        qc.setQueryData<EstadoCompletoSgia>(KEY_SGIA, (prev) => {
          if (!prev) return prev;
          const nextTel = { ...prev.telemetria };
          for (const pt of d.puntos) {
            const lista = nextTel[pt.sistemaCodigo] ?? [];
            nextTel[pt.sistemaCodigo] = lista.concat(pt).slice(-90);
          }
          return { ...prev, sistemas: d.sistemas, telemetria: nextTel };
        });
      } catch {
        /* ignorar evento parcial */
      }
    };

    const alSistema = (ev: MessageEvent<string>) => {
      marcarVivo();
      try {
        const sys = JSON.parse(ev.data) as SistemaIa;
        qc.setQueryData<EstadoCompletoSgia>(KEY_SGIA, (prev) =>
          prev ? { ...prev, sistemas: prev.sistemas.map((s) => (s.codigo === sys.codigo ? sys : s)) } : prev,
        );
      } catch {
        /* ignorar */
      }
    };

    const alDecision = (ev: MessageEvent<string>) => {
      marcarVivo();
      try {
        const dec = JSON.parse(ev.data) as DecisionSgia;
        qc.setQueryData<EstadoCompletoSgia>(KEY_SGIA, (prev) => {
          if (!prev) return prev;
          const existe = prev.decisiones.some((x) => x.codigo === dec.codigo);
          const decisiones = existe ? prev.decisiones.map((x) => (x.codigo === dec.codigo ? dec : x)) : [dec, ...prev.decisiones];
          return { ...prev, decisiones };
        });
      } catch {
        /* ignorar */
      }
    };

    const alDatos = (ev: MessageEvent<string>) => {
      marcarVivo();
      try {
        const conjuntosDatos = JSON.parse(ev.data) as ConjuntoDatos[];
        qc.setQueryData<EstadoCompletoSgia>(KEY_SGIA, (prev) => (prev ? { ...prev, conjuntosDatos } : prev));
      } catch {
        /* ignorar */
      }
    };

    const alEvaluador = (ev: MessageEvent<string>) => {
      marcarVivo();
      try {
        const evaluador = JSON.parse(ev.data) as EstadoEvaluador;
        qc.setQueryData<EstadoCompletoSgia>(KEY_SGIA, (prev) => (prev ? { ...prev, evaluador } : prev));
      } catch {
        /* ignorar */
      }
    };

    const alBitacora = (ev: MessageEvent<string>) => {
      marcarVivo();
      try {
        const entry = JSON.parse(ev.data) as BitacoraSgia;
        qc.setQueryData<EstadoCompletoSgia>(KEY_SGIA, (prev) => {
          if (!prev || prev.bitacora.some((x) => x.id === entry.id)) return prev;
          return { ...prev, bitacora: [entry, ...prev.bitacora].slice(0, 150) };
        });
      } catch {
        /* ignorar */
      }
    };

    const alAlerta = (ev: MessageEvent<string>) => {
      marcarVivo();
      try {
        const a = JSON.parse(ev.data) as { sistemaCodigo: string; psi: number };
        avisar(`Alerta de deriva en ${a.sistemaCodigo}: PSI ${a.psi.toFixed(3)} supera el umbral crítico 0,25.`, 'error');
      } catch {
        /* ignorar */
      }
    };

    es.onopen = marcarVivo;
    es.onerror = () => setEstado('reconectando');
    es.addEventListener('conectado', alConectado);
    es.addEventListener('pulso', alPulso);
    es.addEventListener('telemetria', alTelemetria);
    es.addEventListener('sistema', alSistema);
    es.addEventListener('decision', alDecision);
    es.addEventListener('datos', alDatos);
    es.addEventListener('evaluador', alEvaluador);
    es.addEventListener('bitacora', alBitacora);
    es.addEventListener('alerta', alAlerta);

    return () => {
      es.close();
    };
  }, [habilitado, qc, avisar]);

  return { estado, ultimoPulso };
}

export function useMutacionesSgia() {
  const qc = useQueryClient();
  const avisar = useAvisos();

  const respaldo = useMutation({
    mutationFn: async ({ codigo, activar }: { codigo: string; activar: boolean }) =>
      (await api.patch<SistemaIa>(`/sgia/sistemas/${encodeURIComponent(codigo)}/respaldo`, { activar })).datos,
    onSuccess: (sys) => {
      qc.setQueryData<EstadoCompletoSgia>(KEY_SGIA, (prev) =>
        prev ? { ...prev, sistemas: prev.sistemas.map((s) => (s.codigo === sys.codigo ? sys : s)) } : prev,
      );
      avisar(sys.respaldo ? `${sys.codigo} conmutado a respaldo determinista (ISO/IEC 20000-1).` : `${sys.codigo} restaurado a operación IA.`);
    },
    onError: (e: Error) => avisar(e.message, 'error'),
  });

  const simularDeriva = useMutation({
    mutationFn: async (sistemaCodigo: string) =>
      (await api.post<{ ok: boolean }>('/sgia/simular-deriva', { sistemaCodigo })).datos,
    onSuccess: (_, sistemaCodigo) => {
      void qc.invalidateQueries({ queryKey: KEY_SGIA });
      avisar(`Deriva controlada inyectada en ${sistemaCodigo} (PSI > 0,25). Alerta y recalibración generadas.`, 'error');
    },
    onError: (e: Error) => avisar(e.message, 'error'),
  });

  const escanearPii = useMutation({
    mutationFn: async () => (await api.post<ConjuntoDatos[]>('/sgia/datos/escanear', {})).datos,
    onSuccess: (conjuntosDatos) => {
      qc.setQueryData<EstadoCompletoSgia>(KEY_SGIA, (prev) => (prev ? { ...prev, conjuntosDatos } : prev));
      avisar(`Verificación PII completada sobre ${conjuntosDatos.length} fuentes sin exposición detectada.`);
    },
    onError: (e: Error) => avisar(e.message, 'error'),
  });

  const crearDecision = useMutation({
    mutationFn: async (body: { sistemaCodigo: string; titulo: string; justificacion?: string; marco?: string; prioridad?: 'Alta' | 'Media' | 'Baja' }) =>
      (await api.post<DecisionSgia>('/sgia/decisiones', body)).datos,
    onSuccess: (dec) => {
      qc.setQueryData<EstadoCompletoSgia>(KEY_SGIA, (prev) =>
        prev ? { ...prev, decisiones: [dec, ...prev.decisiones.filter((x) => x.codigo !== dec.codigo)] } : prev,
      );
      avisar(`Decisión ${dec.codigo} registrada en el comité CIO/Gerencia.`);
    },
    onError: (e: Error) => avisar(e.message, 'error'),
  });

  const resolverDecision = useMutation({
    mutationFn: async ({ codigo, aprobar, nota }: { codigo: string; aprobar: boolean; nota?: string }) =>
      (await api.post<DecisionSgia>(`/sgia/decisiones/${encodeURIComponent(codigo)}/${aprobar ? 'aprobar' : 'rechazar'}`, { nota })).datos,
    onSuccess: (dec) => {
      void qc.invalidateQueries({ queryKey: KEY_SGIA });
      avisar(`Decisión ${dec.codigo} ${dec.estado === 'aprobada' ? 'aprobada' : 'rechazada'} y encadenada en bitácora.`);
    },
    onError: (e: Error) => avisar(e.message, 'error'),
  });

  const guardarEvaluador = useMutation({
    mutationFn: async (body: { escenario: EscenarioEvaluador; sector: SectorEvaluador; respuestas: number[] }) =>
      (await api.put<EstadoEvaluador>('/sgia/evaluador', body)).datos,
    onSuccess: (evaluador) => {
      qc.setQueryData<EstadoCompletoSgia>(KEY_SGIA, (prev) => (prev ? { ...prev, evaluador } : prev));
      avisar('Evaluación IA guardada en PostgreSQL y sincronizada en vivo.');
    },
    onError: (e: Error) => avisar(e.message, 'error'),
  });

  const verificarCadena = () =>
    api.get<{ valida: boolean; entradas: number; cabeza?: string; rotaEn?: number }>('/sgia/bitacora/verificar');

  const descargarBitacoraCsv = async () => {
    const url = `${BASE}/sgia/bitacora.csv`;
    if (ORIGEN_API) {
      await descargarConToken(url, 'bitacora_gobierno_tecnificate.csv');
    } else {
      await descargarConToken(url, 'bitacora_gobierno_tecnificate.csv');
    }
    avisar('Bitácora CSV descargada correctamente.');
  };

  return {
    respaldo,
    simularDeriva,
    escanearPii,
    crearDecision,
    resolverDecision,
    guardarEvaluador,
    verificarCadena,
    descargarBitacoraCsv,
  };
}
