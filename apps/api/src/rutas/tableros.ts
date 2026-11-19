import { aLegacy, CASO_BASE, desdeLegacy, type Tablero } from '@tecnificate/engine';
import { ponerRevision, revisionEsperada, type App } from '../app.js';
import { mes, paramTablero, texto, textoNoVacio } from '../esquemas/comunes.js';
import { esquemaParametros, esquemaPesos, esquemaTablero, problemasIntegridad } from '../esquemas/tablero.js';
import { z } from '../esquemas/zod.js';
import { invalido } from '../errores.js';
import { editarCabecera, editarParametros, editarPesos } from '../repos/edicion.js';
import { modificarTablero } from '../repos/cambios.js';
import { crearTablero, eliminarTablero, infoTablero, leerTablero, listarTableros, reemplazarContenido } from '../repos/tableros.js';
import { autorDe, cabeceraIfMatch, conRevision, errores } from './comun.js';

const esquemaInfo = z.object({
  id: z.uuid(),
  nombre: z.string(),
  descripcion: z.string(),
  revision: z.number().int(),
  creadoEn: z.string(),
  actualizadoEn: z.string(),
});
const esquemaClaves = z.object({ mediciones: z.array(z.number()), evaluaciones: z.array(z.number()), riesgos: z.array(z.number()) });
const tableroCompleto = z.object({
  info: esquemaInfo,
  tablero: esquemaTablero,
  claves: esquemaClaves.describe('Ids de mediciones, evaluaciones y riesgos, en el mismo orden que en el tablero'),
});

/**
 * Acepta un tablero en el formato del motor o en el del HTML original (con `kpis`,
 * `acc`…, o su exportación con la clave `D`), lo valida y revisa sus referencias.
 */
export function validarDatosTablero(datos: unknown): Tablero {
  let candidato: unknown = datos;
  const d = datos as Record<string, unknown> | null;
  if (d && typeof d === 'object' && ('kpis' in d || (d.D && typeof d.D === 'object'))) {
    try {
      candidato = desdeLegacy(d);
    } catch (e) {
      throw invalido((e as Error).message);
    }
  }
  const r = esquemaTablero.safeParse(candidato);
  if (!r.success) {
    throw invalido(
      'El tablero importado tiene datos no válidos.',
      r.error.issues.slice(0, 50).map((i) => ({
        campo: i.path.reduce<string>((a, p) => (typeof p === 'number' ? `${a}[${p}]` : a ? `${a}.${String(p)}` : String(p)), ''),
        mensaje: i.message,
      })),
    );
  }
  const t = r.data as Tablero;
  const problemas = problemasIntegridad(t);
  if (problemas.length) throw invalido('El tablero importado tiene referencias que no cuadran.', problemas.slice(0, 50));
  return t;
}

export function rutasTableros(app: App): void {
  app.get(
    '/tableros',
    { schema: { tags: ['Tableros'], summary: 'Lista los tableros', response: { 200: z.array(esquemaInfo) } } },
    async () => listarTableros(app.db),
  );

  app.post(
    '/tableros',
    {
      schema: {
        tags: ['Tableros'],
        summary: 'Crea un tablero',
        description: 'Parte del caso TECNIFICATE en su línea base, o de una copia de otro tablero si se indica `copiarDe`.',
        body: z.object({ nombre: textoNoVacio, descripcion: texto.optional(), copiarDe: z.uuid().optional() }).strict(),
        response: { 201: tableroCompleto, ...errores },
      },
    },
    async (req, reply) => {
      const copia = req.body.copiarDe ? await leerTablero(app.db, req.body.copiarDe) : null;
      const origen = copia ? `como copia de «${copia.info.nombre}» (revisión ${copia.info.revision})` : 'con el caso TECNIFICATE en su línea base';
      const id = await crearTablero(app.db, req.body, copia?.tablero ?? CASO_BASE, autorDe(req), origen);
      const r = await leerTablero(app.db, id);
      ponerRevision(reply, r.info.revision);
      return reply.status(201).header('location', `/api/v1/tableros/${id}`).send(r);
    },
  );

  app.post(
    '/tableros/importar',
    {
      schema: {
        tags: ['Tableros'],
        summary: 'Crea un tablero a partir de un archivo exportado',
        description: 'Acepta la exportación de esta API o la del tablero HTML original. Rechaza el archivo completo si algo no es válido y dice qué.',
        body: z.object({ nombre: textoNoVacio, descripcion: texto.optional(), datos: z.unknown().describe('Tablero exportado') }).strict(),
        response: { 201: tableroCompleto, ...errores },
      },
    },
    async (req, reply) => {
      const t = validarDatosTablero(req.body.datos);
      const id = await crearTablero(app.db, req.body, t, autorDe(req), 'desde un archivo exportado');
      const r = await leerTablero(app.db, id);
      ponerRevision(reply, r.info.revision);
      return reply.status(201).header('location', `/api/v1/tableros/${id}`).send(r);
    },
  );

  app.get(
    '/tableros/:tableroId',
    {
      schema: {
        tags: ['Tableros'],
        summary: 'Un tablero completo, en el formato del motor',
        description: 'La cabecera ETag trae la revisión actual.',
        params: paramTablero,
        response: { 200: tableroCompleto, ...errores },
      },
    },
    async (req, reply) => {
      const r = await leerTablero(app.db, req.params.tableroId);
      ponerRevision(reply, r.info.revision);
      return r;
    },
  );

  app.patch(
    '/tableros/:tableroId',
    {
      schema: {
        tags: ['Tableros'],
        summary: 'Cambia el nombre, la descripción, el inicio del plan o el mes actual',
        params: paramTablero,
        headers: cabeceraIfMatch,
        body: z
          .object({
            nombre: textoNoVacio,
            descripcion: texto,
            inicio: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use el formato AAAA-MM'),
            mesActual: mes.nullable().describe('null = se calcula con la fecha de hoy'),
          })
          .partial()
          .strict()
          .refine((v) => Object.keys(v).length > 0, 'Envíe al menos un campo para cambiar'),
        response: { 200: esquemaInfo, ...errores },
      },
    },
    async (req, reply) => {
      const { revision } = await modificarTablero(app.db, req.params.tableroId, revisionEsperada(req), autorDe(req), (tx) => editarCabecera(tx, req.params.tableroId, req.body));
      ponerRevision(reply, revision);
      return infoTablero(app.db, req.params.tableroId);
    },
  );

  app.delete(
    '/tableros/:tableroId',
    { schema: { tags: ['Tableros'], summary: 'Elimina un tablero y todos sus datos', params: paramTablero, response: { 204: z.null(), ...errores } } },
    async (req, reply) => {
      await eliminarTablero(app.db, req.params.tableroId, autorDe(req));
      return reply.status(204).send(null);
    },
  );

  app.put(
    '/tableros/:tableroId/contenido',
    {
      schema: {
        tags: ['Tableros'],
        summary: 'Reemplaza todo el contenido con un archivo exportado',
        description: 'Conserva el id, el nombre y los escenarios guardados. Es todo o nada: si algo falla, el tablero queda como estaba.',
        params: paramTablero,
        headers: cabeceraIfMatch,
        body: z.object({ datos: z.unknown() }).strict(),
        response: { 200: tableroCompleto, ...errores },
      },
    },
    async (req, reply) => {
      const t = validarDatosTablero(req.body.datos);
      const { revision } = await modificarTablero(app.db, req.params.tableroId, revisionEsperada(req), autorDe(req), (tx) => reemplazarContenido(tx, req.params.tableroId, t));
      ponerRevision(reply, revision);
      return leerTablero(app.db, req.params.tableroId);
    },
  );

  app.get(
    '/tableros/:tableroId/exportar',
    {
      schema: {
        tags: ['Tableros'],
        summary: 'Descarga el tablero como archivo JSON',
        description: '`formato=motor` (por defecto) sirve para importarlo en esta API; `formato=html`, para abrirlo en el tablero HTML original.',
        params: paramTablero,
        querystring: z.object({ formato: z.enum(['motor', 'html']).default('motor') }),
      },
    },
    async (req, reply) => {
      const { info, tablero } = await leerTablero(app.db, req.params.tableroId);
      const nombre = info.nombre.normalize('NFD').replace(/[^\w-]+/g, '-').replace(/-+/g, '-').toLowerCase().slice(0, 60) || 'tablero';
      const cuerpo =
        req.query.formato === 'html'
          ? { app: 'tecnificate-cio', v: tablero.version, exportado: new Date().toISOString(), D: aLegacy(tablero) }
          : { formato: 'tecnificate-cio/motor', version: tablero.version, exportado: new Date().toISOString(), tablero: info.nombre, datos: tablero };
      ponerRevision(reply, info.revision);
      return reply.header('content-disposition', `attachment; filename="${nombre}.json"`).send(cuerpo);
    },
  );

  app.get(
    '/tableros/:tableroId/parametros',
    { schema: { tags: ['Tableros'], summary: 'Parámetros del modelo', params: paramTablero, response: { 200: esquemaParametros, ...errores } } },
    async (req, reply) => {
      const r = await leerTablero(app.db, req.params.tableroId);
      ponerRevision(reply, r.info.revision);
      return r.tablero.parametros;
    },
  );

  app.patch(
    '/tableros/:tableroId/parametros',
    {
      schema: {
        tags: ['Tableros'],
        summary: 'Cambia parámetros del modelo',
        description: 'Umbrales del semáforo, efecto causal, lente, exigencia de metas y acción que mide las líneas base.',
        params: paramTablero,
        headers: cabeceraIfMatch,
        body: esquemaParametros.partial().refine((v) => Object.keys(v).length > 0, 'Envíe al menos un campo para cambiar'),
        response: { 200: conRevision({ parametros: esquemaParametros }), ...errores },
      },
    },
    async (req, reply) => {
      const { revision } = await modificarTablero(app.db, req.params.tableroId, revisionEsperada(req), autorDe(req), (tx) => editarParametros(tx, req.params.tableroId, req.body));
      ponerRevision(reply, revision);
      return { revision, parametros: (await leerTablero(app.db, req.params.tableroId)).tablero.parametros };
    },
  );

  app.patch(
    '/tableros/:tableroId/pesos',
    {
      schema: {
        tags: ['Tableros'],
        summary: 'Cambia el peso de las perspectivas en el índice de cumplimiento',
        params: paramTablero,
        headers: cabeceraIfMatch,
        body: esquemaPesos.partial().refine((v) => Object.keys(v).length > 0, 'Envíe al menos un campo para cambiar'),
        response: { 200: conRevision({ pesos: esquemaPesos }), ...errores },
      },
    },
    async (req, reply) => {
      const { revision } = await modificarTablero(app.db, req.params.tableroId, revisionEsperada(req), autorDe(req), (tx) =>
        editarPesos(tx, req.params.tableroId, req.body as Record<string, number>),
      );
      ponerRevision(reply, revision);
      return { revision, pesos: (await leerTablero(app.db, req.params.tableroId)).tablero.pesos };
    },
  );

}
