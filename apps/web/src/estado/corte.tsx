/**
 * El corte: mes, ciclo de seguimiento, escenario y simulación.
 *
 * Todo se calcula en el navegador con el mismo motor que usa la API. Mover el mes
 * o un control del simulador no hace ninguna petición: recalcula al instante. Lo
 * que se guarda (una medición, una meta) sí va a la API, y al volver los datos el
 * cálculo se repite solo.
 *
 * El mes, el ciclo y el escenario viajan en la dirección (?mes=12&ciclo=3&esc=pes),
 * así un enlace muestra exactamente el mismo corte a quien lo abra.
 */
import { calcular, nuevoEscenario, periodos, type Escenario, type Resultado, type Tablero } from '@tecnificate/engine';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import type { EscenarioGuardado, TableroCompleto } from '../api/tipos';

export const CICLOS = { 1: ['Mensual', 'mes'], 3: ['Trimestral', 'trimestre'], 4: ['Cuatrimestral', 'cuatrimestre'], 6: ['Semestral', 'semestre'] } as const;
export type Ciclo = keyof typeof CICLOS;
export const PREDEFINIDOS = ['plan', 'pes', 'opt'] as const;

/** Ajustes del simulador sobre el escenario elegido. La exigencia de las metas es un parámetro del tablero. */
export type Ajustes = Partial<Pick<Escenario, 'ritmo' | 'retraso' | 'efectividad' | 'sobrecosto' | 'fases' | 'proyectos'>> & { exigencia?: number };

export interface Corte {
  datos: TableroCompleto;
  /** El tablero con el que se calcula (incluye la exigencia simulada). */
  tablero: Tablero;
  escenarios: EscenarioGuardado[];
  escRef: string;
  elegirEscenario: (ref: string) => void;
  /** Escenario elegido, sin ajustes. */
  base: Escenario;
  /** Escenario con el que se calcula: el elegido más los ajustes del simulador. */
  escenario: Escenario;
  ajustes: Ajustes;
  ajustar: (a: Ajustes) => void;
  reiniciarAjustes: () => void;
  simulando: boolean;
  R: Resultado;
  /** El plan original, para comparar. */
  RP: Resultado;
  mes: number;
  irAMes: (m: number) => void;
  ciclo: Ciclo;
  elegirCiclo: (c: Ciclo) => void;
  /** Meses de corte del ciclo. */
  xs: number[];
  mesPrevio: number;
  reproduciendo: boolean;
  alternarReproducir: () => void;
}

const Contexto = createContext<Corte | null>(null);

/** Escenario predefinido con todos los proyectos del tablero financiados. */
export function escenarioPredefinido(id: string, t: Tablero): Escenario {
  const e = nuevoEscenario(id);
  return { ...e, proyectos: Object.fromEntries(t.proyectos.map((p) => [p.id, true])) };
}

/** Quita los datos de la base (fechas, predefinido) para dárselo al motor. */
export function paraMotor(e: EscenarioGuardado): Escenario {
  const { predefinido: _p, creadoEn: _c, actualizadoEn: _a, ...esc } = e;
  return { ...esc, fases: Object.fromEntries(Object.entries(esc.fases).map(([k, v]) => [Number(k), v])) };
}

export function aplicarAjustes(base: Escenario, a: Ajustes): Escenario {
  const { exigencia: _x, ...resto } = a;
  return { ...base, ...resto, fases: { ...base.fases, ...a.fases }, proyectos: { ...base.proyectos, ...a.proyectos } };
}

const entero = (v: string | null, def: number) => (v != null && /^\d+$/.test(v) ? Number(v) : def);
const AHORA = new Date();

export function ProveedorCorte({ datos, escenarios, children }: { datos: TableroCompleto; escenarios: EscenarioGuardado[]; children: ReactNode }) {
  const [params, setParams] = useSearchParams();
  const [ajustes, setAjustes] = useState<Ajustes>({});
  const [reproduciendo, setReproduciendo] = useState(false);
  const t = datos.tablero;

  const escRef = params.get('esc') ?? 'plan';
  const guardado = escenarios.find((e) => e.id === escRef && !e.predefinido);
  const base = useMemo(
    () => (guardado ? paraMotor(guardado) : escenarioPredefinido((PREDEFINIDOS as readonly string[]).includes(escRef) ? escRef : 'plan', t)),
    [guardado, escRef, t],
  );
  const escenario = useMemo(() => aplicarAjustes(base, ajustes), [base, ajustes]);
  const tablero = useMemo(
    () => (ajustes.exigencia == null ? t : { ...t, parametros: { ...t.parametros, exigenciaMetas: ajustes.exigencia } }),
    [t, ajustes.exigencia],
  );
  const R = useMemo(() => calcular(tablero, escenario, { ahora: AHORA }), [tablero, escenario]);
  const RP = useMemo(() => calcular(t, escenarioPredefinido('plan', t), { ahora: AHORA }), [t]);

  const horizonte = t.meta.horizonte;
  const mes = Math.min(horizonte, entero(params.get('mes'), R.mesActual));
  const cicloP = entero(params.get('ciclo'), 1);
  const ciclo = (cicloP in CICLOS ? cicloP : 1) as Ciclo;

  const cambiar = useCallback(
    (clave: string, valor: string | null) =>
      setParams(
        (p) => {
          const n = new URLSearchParams(p);
          if (valor == null) n.delete(clave);
          else n.set(clave, valor);
          return n;
        },
        { replace: true },
      ),
    [setParams],
  );
  const irAMes = useCallback((m: number) => cambiar('mes', String(Math.max(0, Math.min(horizonte, Math.round(m))))), [cambiar, horizonte]);

  /* Reproducir: avanza un ciclo cada 0,9 s hasta el final del plan */
  const mesRef = useRef(mes);
  mesRef.current = mes;
  useEffect(() => {
    if (!reproduciendo) return;
    const id = window.setInterval(() => {
      const sig = mesRef.current + ciclo;
      if (sig > horizonte) {
        setReproduciendo(false);
        return;
      }
      irAMes(sig);
    }, 900);
    return () => window.clearInterval(id);
  }, [reproduciendo, ciclo, horizonte, irAMes]);

  const simulando = Object.keys(ajustes).length > 0;
  const valor = useMemo<Corte>(
    () => ({
      datos,
      tablero,
      escenarios,
      escRef: guardado ? escRef : (PREDEFINIDOS as readonly string[]).includes(escRef) ? escRef : 'plan',
      elegirEscenario: (ref) => {
        setAjustes({});
        cambiar('esc', ref === 'plan' ? null : ref);
      },
      base,
      escenario,
      ajustes,
      ajustar: (a) => setAjustes((x) => ({ ...x, ...a })),
      reiniciarAjustes: () => setAjustes({}),
      simulando,
      R,
      RP,
      mes,
      irAMes,
      ciclo,
      elegirCiclo: (c) => cambiar('ciclo', c === 1 ? null : String(c)),
      xs: periodos(horizonte, ciclo),
      mesPrevio: Math.max(0, mes - ciclo),
      reproduciendo,
      alternarReproducir: () => {
        if (!reproduciendo && mes >= horizonte) irAMes(0);
        setReproduciendo((r) => !r);
      },
    }),
    [datos, tablero, escenarios, guardado, escRef, cambiar, base, escenario, ajustes, simulando, R, RP, mes, irAMes, ciclo, horizonte, reproduciendo],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useCorte(): Corte {
  const c = useContext(Contexto);
  if (!c) throw new Error('useCorte fuera de ProveedorCorte');
  return c;
}
