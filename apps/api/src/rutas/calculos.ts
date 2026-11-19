import { alertas, calcular, csvIndicadores, nuevoEscenario, type Escenario } from '@tecnificate/engine';
import { ponerRevision, type App } from '../app.js';
import { consultaCorte, paramTablero } from '../esquemas/comunes.js';
import { z } from '../esquemas/zod.js';
import { obtenerEscenario, paraMotor } from '../repos/escenarios.js';
import { leerTablero } from '../repos/tableros.js';
import { compararConPlan, corteDesdeResultado } from '../servicios/corte.js';
import { camposEscenario } from './escenarios.js';
import { errores } from './comun.js';

const DESCRIPCION = 'Resultado del motor; la forma está en docs/fase-2-api.md';

export function rutasCalculos(app: App): void {
  /** Carga el tablero, resuelve el escenario y calcula con el motor. */
  async function preparar(tableroId: string, escenarioRef: string) {
    const { info, tablero } = await leerTablero(app.db, tableroId);
    const escenario = paraMotor(await obtenerEscenario(app.db, tableroId, escenarioRef));
    const R = calcular(tablero, escenario, { ahora: app.ahora() });
    return { info, tablero, escenario, R };
  }

  app.get(
    '/tableros/:tableroId/corte',
    {
      schema: {
        tags: ['Cálculos'],
        summary: 'Todo el tablero en un mes de corte',
        description:
          'Resumen, indicadores con su semáforo, alertas, cambios frente al ciclo anterior, próximos hitos, acciones, proyectos, madurez, brechas, ISO 38500, cadena de valor, causas críticas, Cassidy y riesgos.',
        params: paramTablero,
        querystring: consultaCorte,
        response: { 200: z.any().describe(DESCRIPCION), ...errores },
      },
    },
    async (req, reply) => {
      const { info, tablero, R } = await preparar(req.params.tableroId, req.query.escenario);
      ponerRevision(reply, info.revision);
      return corteDesdeResultado(info, tablero, R, req.query.mes ?? R.mesActual, req.query.ciclo);
    },
  );

  app.get(
    '/tableros/:tableroId/resultado',
    {
      schema: {
        tags: ['Cálculos'],
        summary: 'Todas las series del motor, del mes 0 al 36',
        description: 'Es la salida completa de `calcular`. Sirve para graficar tendencias o para comprobar los cálculos.',
        params: paramTablero,
        querystring: consultaCorte.pick({ escenario: true }),
        response: { 200: z.any().describe(DESCRIPCION), ...errores },
      },
    },
    async (req, reply) => {
      const { info, R } = await preparar(req.params.tableroId, req.query.escenario);
      ponerRevision(reply, info.revision);
      return R;
    },
  );

  app.get(
    '/tableros/:tableroId/alertas',
    {
      schema: {
        tags: ['Cálculos'],
        summary: 'Alertas para la dirección en un mes de corte',
        params: paramTablero,
        querystring: consultaCorte.pick({ mes: true, escenario: true }),
        response: { 200: z.any().describe(DESCRIPCION), ...errores },
      },
    },
    async (req, reply) => {
      const { info, tablero, R } = await preparar(req.params.tableroId, req.query.escenario);
      ponerRevision(reply, info.revision);
      const mes = req.query.mes ?? R.mesActual;
      return { mes, alertas: alertas(tablero, R, mes) };
    },
  );

  app.post(
    '/tableros/:tableroId/simulaciones',
    {
      schema: {
        tags: ['Cálculos'],
        summary: 'Simula un escenario sin guardarlo',
        description:
          'Parte de `base` (plan, pes, opt o un escenario guardado) y le aplica los cambios enviados. Devuelve el corte del mes y la diferencia frente al plan. No modifica nada.',
        params: paramTablero,
        body: z
          .object({
            base: z.string().default('plan'),
            mes: z.number().int().min(0).max(36).optional(),
            ciclo: z.union([z.literal(1), z.literal(3), z.literal(4), z.literal(6)]).default(1),
            ...camposEscenario,
          })
          .partial({ ritmo: true, retraso: true, efectividad: true, sobrecosto: true, fases: true, proyectos: true })
          .strict(),
        response: { 200: z.any().describe(DESCRIPCION), ...errores },
      },
    },
    async (req) => {
      const b = req.body;
      const { info, tablero } = await leerTablero(app.db, req.params.tableroId);
      const base = paraMotor(await obtenerEscenario(app.db, req.params.tableroId, b.base));
      const escenario: Escenario = {
        ...base,
        id: 'simulacion',
        nombre: 'Simulación',
        ritmo: b.ritmo ?? base.ritmo,
        retraso: b.retraso ?? base.retraso,
        efectividad: b.efectividad ?? base.efectividad,
        sobrecosto: b.sobrecosto ?? base.sobrecosto,
        fases: { ...base.fases, ...Object.fromEntries(Object.entries(b.fases ?? {}).filter(([, v]) => v !== undefined)) },
        proyectos: { ...base.proyectos, ...(b.proyectos ?? {}) },
      };
      const R = calcular(tablero, escenario, { ahora: app.ahora() });
      const mes = b.mes ?? R.mesActual;
      return {
        ...corteDesdeResultado(info, tablero, R, mes, b.ciclo),
        frenteAlPlan: compararConPlan(tablero, escenario, nuevoEscenario('plan'), mes, app.ahora()),
      };
    },
  );

  app.get(
    '/tableros/:tableroId/indicadores.csv',
    {
      schema: {
        tags: ['Cálculos'],
        summary: 'Series de los indicadores en CSV',
        description: 'Separador punto y coma y coma decimal, para abrir en Excel con configuración regional de Colombia.',
        params: paramTablero,
        querystring: consultaCorte.pick({ escenario: true, ciclo: true }),
      },
    },
    async (req, reply) => {
      const { info, tablero, R } = await preparar(req.params.tableroId, req.query.escenario);
      ponerRevision(reply, info.revision);
      return reply
        .type('text/csv; charset=utf-8')
        .header('content-disposition', 'attachment; filename="indicadores.csv"')
        .send('﻿' + csvIndicadores(tablero, R, req.query.ciclo));
    },
  );
}
