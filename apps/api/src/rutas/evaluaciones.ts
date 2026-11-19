import { calcular, nuevoEscenario } from '@tecnificate/engine';
import { ponerRevision, revisionEsperada, type App } from '../app.js';
import { entero, idNumerico, mes, noVacio, paramTablero, textoNoVacio } from '../esquemas/comunes.js';
import { z } from '../esquemas/zod.js';
import { crearEvaluacion, editarEvaluacion, editarPuntaje, eliminarEvaluacion, listarEvaluaciones } from '../repos/edicion.js';
import { modificarTablero } from '../repos/cambios.js';
import { infoTablero, leerTablero } from '../repos/tableros.js';
import { autorDe, cabeceraIfMatch, conRevision, errores } from './comun.js';

const esquemaEvaluacionGuardada = z.object({
  id: z.number().int(),
  nombre: z.string(),
  fecha: z.string(),
  mes: z.number().int(),
  puntajes: z.array(z.number().int()),
  elementos: z.array(z.number().int()).describe('Total de cada elemento: enfoque, traslado, sincronización y cultura'),
  total: z.number().int().describe('Sobre 400'),
  lineaBase: z.boolean(),
});
const fecha = z.string().regex(/^$|^\d{4}-\d{2}(-\d{2})?$/, 'Use AAAA-MM o AAAA-MM-DD');
const puntajes = z.array(entero(0, 10)).length(40, 'El diagnóstico tiene exactamente 40 enunciados');
const paramEvaluacion = paramTablero.extend({ evaluacionId: idNumerico });

export function rutasEvaluaciones(app: App): void {
  const buscar = async (tableroId: string, id: number) => (await listarEvaluaciones(app.db, tableroId)).find((e) => e.id === id)!;

  app.get(
    '/tableros/:tableroId/evaluaciones',
    { schema: { tags: ['Diagnóstico BSC'], summary: 'Evaluaciones registradas', params: paramTablero, response: { 200: z.array(esquemaEvaluacionGuardada), ...errores } } },
    async (req, reply) => {
      ponerRevision(reply, (await infoTablero(app.db, req.params.tableroId)).revision);
      return listarEvaluaciones(app.db, req.params.tableroId);
    },
  );

  app.post(
    '/tableros/:tableroId/evaluaciones',
    {
      schema: {
        tags: ['Diagnóstico BSC'],
        summary: 'Registra una nueva aplicación del diagnóstico',
        description: 'Sin `puntajes`, parte de lo que el motor proyecta para ese mes con el escenario plan; después se ajusta cada enunciado.',
        params: paramTablero,
        headers: cabeceraIfMatch,
        body: z.object({ mes, nombre: textoNoVacio.optional(), fecha: fecha.optional(), puntajes: puntajes.optional() }).strict(),
        response: { 201: conRevision({ evaluacion: esquemaEvaluacionGuardada }), ...errores },
      },
    },
    async (req, reply) => {
      const { tableroId } = req.params;
      const { tablero } = await leerTablero(app.db, tableroId);
      const b = req.body;
      const proyectados = calcular(tablero, nuevoEscenario('plan'), { ahora: app.ahora() }).bsc[b.mes]!.puntajes;
      const [y, m] = tablero.meta.inicio.split('-').map(Number) as [number, number];
      const i = m - 1 + b.mes;
      const datos = {
        mes: b.mes,
        nombre: b.nombre ?? `Eval ${tablero.evaluaciones.length + 1}`,
        fecha: b.fecha ?? `${y + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`,
        puntajes: b.puntajes ?? proyectados,
      };
      const { valor: id, revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => crearEvaluacion(tx, tableroId, datos));
      ponerRevision(reply, revision);
      return reply.status(201).send({ revision, evaluacion: await buscar(tableroId, id) });
    },
  );

  app.patch(
    '/tableros/:tableroId/evaluaciones/:evaluacionId',
    {
      schema: {
        tags: ['Diagnóstico BSC'],
        summary: 'Cambia una evaluación',
        params: paramEvaluacion,
        headers: cabeceraIfMatch,
        body: noVacio(z.object({ nombre: textoNoVacio, fecha, mes, puntajes }).partial()),
        response: { 200: conRevision({ evaluacion: esquemaEvaluacionGuardada }), ...errores },
      },
    },
    async (req, reply) => {
      const { tableroId, evaluacionId } = req.params;
      const { revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => editarEvaluacion(tx, tableroId, evaluacionId, req.body));
      ponerRevision(reply, revision);
      return { revision, evaluacion: await buscar(tableroId, evaluacionId) };
    },
  );

  app.put(
    '/tableros/:tableroId/evaluaciones/:evaluacionId/enunciados/:numero',
    {
      schema: {
        tags: ['Diagnóstico BSC'],
        summary: 'Cambia el puntaje de un enunciado (1 a 40)',
        params: paramEvaluacion.extend({ numero: z.coerce.number().int().min(1).max(40) }),
        headers: cabeceraIfMatch,
        body: z.object({ puntaje: entero(0, 10) }).strict(),
        response: { 200: conRevision({ evaluacion: esquemaEvaluacionGuardada }), ...errores },
      },
    },
    async (req, reply) => {
      const { tableroId, evaluacionId, numero } = req.params;
      const { revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => editarPuntaje(tx, tableroId, evaluacionId, numero, req.body.puntaje));
      ponerRevision(reply, revision);
      return { revision, evaluacion: await buscar(tableroId, evaluacionId) };
    },
  );

  app.delete(
    '/tableros/:tableroId/evaluaciones/:evaluacionId',
    {
      schema: {
        tags: ['Diagnóstico BSC'],
        summary: 'Quita una evaluación',
        description: 'La de línea base (la más antigua) no se puede quitar.',
        params: paramEvaluacion,
        headers: cabeceraIfMatch,
        response: { 200: conRevision({}), ...errores },
      },
    },
    async (req, reply) => {
      const { tableroId, evaluacionId } = req.params;
      const { revision } = await modificarTablero(app.db, tableroId, revisionEsperada(req), autorDe(req), (tx) => eliminarEvaluacion(tx, tableroId, evaluacionId));
      ponerRevision(reply, revision);
      return { revision };
    },
  );
}
