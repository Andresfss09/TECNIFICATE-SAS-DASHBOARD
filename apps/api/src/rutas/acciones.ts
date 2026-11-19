import { ponerRevision, revisionEsperada, type App } from '../app.js';
import { codigo, entero, mesPlan, noVacio, paramCodigo, paramTablero, texto, textoNoVacio } from '../esquemas/comunes.js';
import { esquemaAccion } from '../esquemas/tablero.js';
import { z } from '../esquemas/zod.js';
import { noEncontrado } from '../errores.js';
import { crearAccion, editarAccion, eliminarAccion } from '../repos/edicion.js';
import { modificarTablero } from '../repos/cambios.js';
import { leerTablero } from '../repos/tableros.js';
import { autorDe, cabeceraIfMatch, conRevision, errores } from './comun.js';

const camposAccion = {
  nombre: textoNoVacio,
  fase: entero(1, 4),
  criterioId: codigo.describe('Criterio de madurez que la acción atiende, por ejemplo C05'),
  responsable: texto,
  lider: texto,
  inicio: mesPlan,
  fin: mesPlan,
  indicadorSeguimiento: texto,
  avanceReal: z.number().min(0).max(100).nullable().describe('Avance real en % al mes actual; null = usar el escenario'),
};

export function rutasAcciones(app: App): void {
  app.get(
    '/tableros/:tableroId/acciones',
    { schema: { tags: ['Plan de acción'], summary: 'Las acciones del plan', params: paramTablero, response: { 200: z.array(esquemaAccion), ...errores } } },
    async (req, reply) => {
      const { info, tablero } = await leerTablero(app.db, req.params.tableroId);
      ponerRevision(reply, info.revision);
      return tablero.acciones;
    },
  );

  app.get(
    '/tableros/:tableroId/acciones/:codigo',
    { schema: { tags: ['Plan de acción'], summary: 'Una acción', params: paramCodigo, response: { 200: esquemaAccion, ...errores } } },
    async (req, reply) => {
      const { info, tablero } = await leerTablero(app.db, req.params.tableroId);
      const a = tablero.acciones.find((x) => x.id === req.params.codigo);
      if (!a) throw noEncontrado(`La acción ${req.params.codigo}`);
      ponerRevision(reply, info.revision);
      return a;
    },
  );

  app.post(
    '/tableros/:tableroId/acciones',
    {
      schema: {
        tags: ['Plan de acción'],
        summary: 'Agrega una acción al plan',
        description: 'Sin `codigo`, toma el siguiente de la serie I-01, I-02…',
        params: paramTablero,
        headers: cabeceraIfMatch,
        body: z
          .object({ codigo: codigo.optional(), ...camposAccion, responsable: texto.optional(), lider: texto.optional(), indicadorSeguimiento: texto.optional(), avanceReal: camposAccion.avanceReal.optional() })
          .strict()
          .refine((a) => a.inicio <= a.fin, { message: 'La acción no puede terminar antes de empezar', path: ['fin'] }),
        response: { 201: conRevision({ accion: esquemaAccion }), ...errores },
      },
    },
    async (req, reply) => {
      const { tableroId } = req.params;
      const { valor: c, revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => crearAccion(tx, tableroId, req.body));
      ponerRevision(reply, revision);
      const accion = (await leerTablero(app.db, tableroId)).tablero.acciones.find((a) => a.id === c)!;
      return reply.status(201).header('location', `/api/v1/tableros/${tableroId}/acciones/${c}`).send({ revision, accion });
    },
  );

  app.patch(
    '/tableros/:tableroId/acciones/:codigo',
    {
      schema: {
        tags: ['Plan de acción'],
        summary: 'Cambia una acción: fechas, fase, responsable o avance real',
        params: paramCodigo,
        headers: cabeceraIfMatch,
        body: noVacio(z.object(camposAccion).partial()),
        response: { 200: conRevision({ accion: esquemaAccion }), ...errores },
      },
    },
    async (req, reply) => {
      const { tableroId, codigo: c } = req.params;
      const { revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => editarAccion(tx, tableroId, c, req.body));
      ponerRevision(reply, revision);
      return { revision, accion: (await leerTablero(app.db, tableroId)).tablero.acciones.find((a) => a.id === c)! };
    },
  );

  app.delete(
    '/tableros/:tableroId/acciones/:codigo',
    {
      schema: {
        tags: ['Plan de acción'],
        summary: 'Quita una acción del plan',
        description: 'Deja de mover los indicadores y criterios a los que estaba vinculada; la respuesta los lista. No se puede quitar la acción que mide las líneas base.',
        params: paramCodigo,
        headers: cabeceraIfMatch,
        response: { 200: conRevision({ desvinculada: z.object({ indicadores: z.array(z.string()), criterios: z.array(z.string()) }) }), ...errores },
      },
    },
    async (req, reply) => {
      const { tableroId, codigo: c } = req.params;
      const { valor, revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => eliminarAccion(tx, tableroId, c));
      ponerRevision(reply, revision);
      return { revision, desvinculada: valor };
    },
  );
}
