import { ponerRevision, revisionEsperada, type App } from '../app.js';
import { codigo, noVacio, paramEscenario, paramTablero, textoNoVacio } from '../esquemas/comunes.js';
import { z } from '../esquemas/zod.js';
import { crearEscenario, editarEscenario, eliminarEscenario, listarEscenarios, obtenerEscenario } from '../repos/escenarios.js';
import { modificarTablero } from '../repos/cambios.js';
import { infoTablero } from '../repos/tableros.js';
import { autorDe, cabeceraIfMatch, conRevision, errores } from './comun.js';

const fases = z
  .object({ 1: z.boolean(), 2: z.boolean(), 3: z.boolean(), 4: z.boolean() })
  .partial()
  .strict()
  .describe('Fases financiadas; una fase en false no se ejecuta');
export const camposEscenario = {
  ritmo: z.number().min(10).max(300).describe('Ritmo de ejecución en %; 100 es el plan'),
  retraso: z.number().int().min(0).max(36).describe('Meses que se corre el inicio de cada acción'),
  efectividad: z.number().min(0).max(200).describe('Parte del efecto esperado que llega a los indicadores, en %'),
  sobrecosto: z.number().min(0).max(300).describe('Gasto adicional sobre el presupuesto, en %'),
  fases,
  proyectos: z.record(codigo, z.boolean()).describe('Proyectos financiados, por código; false = sin financiar'),
};
export const esquemaEscenario = z.object({
  id: z.string(),
  nombre: z.string(),
  ritmo: z.number(),
  retraso: z.number(),
  efectividad: z.number(),
  sobrecosto: z.number(),
  fases: z.record(z.string(), z.boolean()),
  proyectos: z.record(z.string(), z.boolean()),
  predefinido: z.boolean(),
  creadoEn: z.string().optional(),
  actualizadoEn: z.string().optional(),
});

export function rutasEscenarios(app: App): void {
  app.get(
    '/tableros/:tableroId/escenarios',
    {
      schema: {
        tags: ['Escenarios'],
        summary: 'Escenarios disponibles',
        description: 'Primero los predefinidos (plan, pes, opt) y luego los guardados en este tablero.',
        params: paramTablero,
        response: { 200: z.array(esquemaEscenario), ...errores },
      },
    },
    async (req, reply) => {
      ponerRevision(reply, (await infoTablero(app.db, req.params.tableroId)).revision);
      return listarEscenarios(app.db, req.params.tableroId);
    },
  );

  app.get(
    '/tableros/:tableroId/escenarios/:escenarioId',
    { schema: { tags: ['Escenarios'], summary: 'Un escenario guardado', params: paramEscenario, response: { 200: esquemaEscenario, ...errores } } },
    async (req) => obtenerEscenario(app.db, req.params.tableroId, req.params.escenarioId),
  );

  app.post(
    '/tableros/:tableroId/escenarios',
    {
      schema: {
        tags: ['Escenarios'],
        summary: 'Guarda un escenario con nombre',
        description: 'Lo que no se envíe toma el valor del plan.',
        params: paramTablero,
        headers: cabeceraIfMatch,
        body: z.object({ nombre: textoNoVacio, ...camposEscenario }).partial({ ritmo: true, retraso: true, efectividad: true, sobrecosto: true, fases: true, proyectos: true }).strict(),
        response: { 201: conRevision({ escenario: esquemaEscenario }), ...errores },
      },
    },
    async (req, reply) => {
      const { tableroId } = req.params;
      await infoTablero(app.db, tableroId);
      const { valor: id, revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => crearEscenario(tx, tableroId, req.body));
      ponerRevision(reply, revision);
      return reply
        .status(201)
        .header('location', `/api/v1/tableros/${tableroId}/escenarios/${id}`)
        .send({ revision, escenario: await obtenerEscenario(app.db, tableroId, id) });
    },
  );

  app.patch(
    '/tableros/:tableroId/escenarios/:escenarioId',
    {
      schema: {
        tags: ['Escenarios'],
        summary: 'Cambia un escenario guardado',
        params: paramEscenario,
        headers: cabeceraIfMatch,
        body: noVacio(z.object({ nombre: textoNoVacio, ...camposEscenario }).partial()),
        response: { 200: conRevision({ escenario: esquemaEscenario }), ...errores },
      },
    },
    async (req, reply) => {
      const { tableroId, escenarioId } = req.params;
      const { revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => editarEscenario(tx, tableroId, escenarioId, req.body));
      ponerRevision(reply, revision);
      return { revision, escenario: await obtenerEscenario(app.db, tableroId, escenarioId) };
    },
  );

  app.delete(
    '/tableros/:tableroId/escenarios/:escenarioId',
    { schema: { tags: ['Escenarios'], summary: 'Elimina un escenario guardado', params: paramEscenario, headers: cabeceraIfMatch, response: { 200: conRevision({}), ...errores } } },
    async (req, reply) => {
      const { tableroId, escenarioId } = req.params;
      const { revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => eliminarEscenario(tx, tableroId, escenarioId));
      ponerRevision(reply, revision);
      return { revision };
    },
  );
}
