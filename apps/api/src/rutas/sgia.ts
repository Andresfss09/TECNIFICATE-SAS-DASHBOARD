/**
 * Rutas REST y canal SSE para los módulos unificados SGIA (Sistemas de IA, telemetría,
 * datos PII, equidad, decisiones, bitácora SHA-256) y Evaluador de Gobernanza IA (OCDE · USC).
 */
import type { FastifyRequest } from 'fastify';
import type { App } from '../app.js';
import { PREGUNTAS_EVALUADOR } from '../datos/sgiaSemilla.js';
import { z } from '../esquemas/zod.js';
import { noEncontrado } from '../errores.js';
import {
  agregarBitacoraSgia,
  cambiarRespaldoSistema,
  crearDecisionSgia,
  escanearConjuntosDatos,
  exportarBitacoraCsv,
  guardarEvaluadorIa,
  obtenerEstadoCompletoSgia,
  resolverDecisionSgia,
  verificarCadenaBitacora,
} from '../repos/sgia.js';
import { emitirEventoSgia, suscribirSgia, totalClientesSgia } from '../servicios/sgiaEventos.js';
import { ejecutarCicloTelemetria, inyectarDerivaSgia, reiniciarDerivaSgia } from '../servicios/sgiaSimulador.js';
import { autorDe, errores } from './comun.js';

const codigoParam = z.object({ codigo: z.string().trim().min(2).max(24) }).strict();
const nombreActor = (req: FastifyRequest) => {
  const a = autorDe(req);
  return `${a.nombre} (${a.rol?.toUpperCase() ?? 'ROL'})`;
};

export function rutasSgia(app: App): void {
  app.get(
    '/sgia/estado',
    {
      schema: {
        tags: ['SGIA y Evaluador IA'],
        summary: 'Estado consolidado SGIA y Evaluador de Gobernanza IA',
        description:
          'Devuelve los sistemas de IA, series recientes de telemetría, catálogo de datos Ley 1581, riesgos NIST AI RMF, métricas Fairlearn, cumplimiento normativo, explicabilidad SHAP, decisiones pendientes/resueltas, bitácora SHA-256 y evaluación OCDE · USC.',
        response: { 200: z.any(), 401: errores[401], 403: errores[403] },
      },
    },
    async () => obtenerEstadoCompletoSgia(app.db),
  );

  app.get(
    '/sgia/eventos',
    {
      schema: {
        tags: ['SGIA y Evaluador IA'],
        summary: 'Flujo SSE en tiempo real SGIA (telemetría, alertas y decisiones)',
        description:
          'Con `Accept: text/event-stream` transmite actualizaciones cada 5 segundos (`telemetria`, `sistema`, `decision`, `datos`, `evaluador`, `bitacora`, `alerta`, `pulso`). Sin esa cabecera devuelve el estado instantáneo de conexión.',
        response: {
          200: z.object({ ok: z.boolean(), clientes: z.number().int(), ts: z.string() }),
          401: errores[401],
          403: errores[403],
        },
      },
    },
    async (req, reply) => {
      const accept = String(req.headers.accept ?? '');
      if (!accept.includes('text/event-stream')) {
        return { ok: true, clientes: totalClientesSgia(), ts: new Date().toISOString() };
      }

      reply.hijack();
      const raw = reply.raw;
      const headers: Record<string, string> = {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      };
      const allowOrigin = reply.getHeader('access-control-allow-origin');
      if (allowOrigin) {
        headers['Access-Control-Allow-Origin'] = String(allowOrigin);
        headers.Vary = 'Origin';
      }
      raw.writeHead(200, headers);

      const enviar = (evento: string, datos: unknown) => {
        if (!raw.writableEnded) raw.write(`event: ${evento}\ndata: ${JSON.stringify(datos)}\n\n`);
      };

      enviar('conectado', { ok: true, ts: new Date().toISOString() });
      const quitar = suscribirSgia((msg) => enviar(msg.tipo, msg.datos));
      const pulso = setInterval(() => enviar('pulso', { ts: new Date().toISOString() }), 5000);
      pulso.unref?.();

      const limpiar = () => {
        clearInterval(pulso);
        quitar();
      };
      req.raw.on('close', limpiar);
      req.raw.on('error', limpiar);
    },
  );

  app.patch(
    '/sgia/sistemas/:codigo/respaldo',
    {
      schema: {
        tags: ['SGIA y Evaluador IA'],
        summary: 'Activa o restaura el respaldo determinista de un sistema de IA',
        params: codigoParam,
        body: z.object({ activar: z.boolean() }).strict(),
        response: { 200: z.any(), 400: errores[400], 401: errores[401], 403: errores[403], 404: errores[404] },
      },
    },
    async (req) => {
      const { sistema, entrada } = await cambiarRespaldoSistema(app.db, req.params.codigo, req.body.activar, nombreActor(req));
      emitirEventoSgia('sistema', sistema);
      emitirEventoSgia('bitacora', entrada);
      return sistema;
    },
  );

  app.post(
    '/sgia/simular-deriva',
    {
      schema: {
        tags: ['SGIA y Evaluador IA'],
        summary: 'Inyecta deriva controlada (PSI > 0,25) para validar alertas y recalibración',
        body: z.object({ sistemaCodigo: z.string().trim().min(2).max(24).default('SIA-01') }).strict(),
        response: {
          200: z.object({ ok: z.boolean(), sistemaCodigo: z.string() }),
          400: errores[400],
          401: errores[401],
          403: errores[403],
          404: errores[404],
        },
      },
    },
    async (req) => {
      const code = req.body.sistemaCodigo;
      if (!inyectarDerivaSgia(code)) throw noEncontrado(`Sistema de IA ${code}`);
      const entrada = await agregarBitacoraSgia(app.db, {
        actor: nombreActor(req),
        ambito: 'Monitoreo',
        accion: 'Prueba de deriva',
        detalle: `Se inyectó una deriva controlada en ${code} para validar el circuito de alerta.`,
      });
      emitirEventoSgia('bitacora', entrada);
      await ejecutarCicloTelemetria(app.db);
      return { ok: true, sistemaCodigo: code };
    },
  );

  app.post(
    '/sgia/datos/escanear',
    {
      schema: {
        tags: ['SGIA y Evaluador IA'],
        summary: 'Ejecuta verificación de exposición de datos personales (PII) sobre fuentes registradas',
        body: z.object({}).strict().optional(),
        response: { 200: z.any(), 401: errores[401], 403: errores[403] },
      },
    },
    async (req) => {
      const { datasets, entrada } = await escanearConjuntosDatos(app.db, nombreActor(req));
      emitirEventoSgia('datos', datasets);
      emitirEventoSgia('bitacora', entrada);
      return datasets;
    },
  );

  app.post(
    '/sgia/decisiones',
    {
      schema: {
        tags: ['SGIA y Evaluador IA'],
        summary: 'Registra una nueva decisión ejecutiva para el comité CIO/Gerencia',
        body: z
          .object({
            sistemaCodigo: z.string().trim().min(2).max(24),
            titulo: z.string().trim().min(3, 'Escriba el título de la decisión').max(220),
            justificacion: z.string().trim().max(500).optional(),
            marco: z.string().trim().max(160).optional(),
            prioridad: z.enum(['Alta', 'Media', 'Baja']).optional(),
          })
          .strict(),
        response: { 201: z.any(), 400: errores[400], 401: errores[401], 403: errores[403], 404: errores[404] },
      },
    },
    async (req, reply) => {
      const { decision, entrada } = await crearDecisionSgia(app.db, req.body, nombreActor(req));
      emitirEventoSgia('decision', decision);
      if (entrada) emitirEventoSgia('bitacora', entrada);
      return reply.status(201).send(decision);
    },
  );

  for (const [verbo, aprobar] of [
    ['aprobar', true],
    ['rechazar', false],
  ] as const) {
    app.post(
      `/sgia/decisiones/:codigo/${verbo}`,
      {
        schema: {
          tags: ['SGIA y Evaluador IA'],
          summary: aprobar ? 'Aprueba una decisión SGIA pendiente' : 'Rechaza una decisión SGIA pendiente',
          params: codigoParam,
          body: z.object({ nota: z.string().trim().max(400).optional() }).strict().optional(),
          response: { 200: z.any(), 400: errores[400], 401: errores[401], 403: errores[403], 409: errores[409] },
        },
      },
      async (req) => {
        const nota = req.body && 'nota' in req.body ? req.body.nota : undefined;
        const { decision, entrada } = await resolverDecisionSgia(app.db, req.params.codigo, aprobar, nota, nombreActor(req));
        if (aprobar && decision.accion === 'recalibrate') {
          reiniciarDerivaSgia(decision.sistemaCodigo);
          await ejecutarCicloTelemetria(app.db);
        }
        emitirEventoSgia('decision', decision);
        emitirEventoSgia('bitacora', entrada);
        return decision;
      },
    );
  }

  app.put(
    '/sgia/evaluador',
    {
      schema: {
        tags: ['SGIA y Evaluador IA'],
        summary: 'Guarda el escenario, sector y respuestas (30 preguntas) del Evaluador IA OCDE · USC',
        body: z
          .object({
            escenario: z.enum(['asis', 'tobe', 'personalizado']),
            sector: z.enum(['Servicios', 'Industrial', 'Comercial']),
            respuestas: z.array(z.number().int().min(0).max(3)).length(PREGUNTAS_EVALUADOR.length),
          })
          .strict(),
        response: { 200: z.any(), 400: errores[400], 401: errores[401], 403: errores[403] },
      },
    },
    async (req) => {
      const { evaluador, entrada } = await guardarEvaluadorIa(app.db, req.body, nombreActor(req));
      emitirEventoSgia('evaluador', evaluador);
      emitirEventoSgia('bitacora', entrada);
      return evaluador;
    },
  );

  app.get(
    '/sgia/bitacora/verificar',
    {
      schema: {
        tags: ['SGIA y Evaluador IA'],
        summary: 'Verifica la integridad criptográfica de la cadena SHA-256 en la bitácora SGIA',
        response: {
          200: z.object({
            valida: z.boolean(),
            entradas: z.number().int(),
            cabeza: z.string().optional(),
            rotaEn: z.number().int().optional(),
          }),
          401: errores[401],
          403: errores[403],
        },
      },
    },
    async () => verificarCadenaBitacora(app.db),
  );

  app.get(
    '/sgia/bitacora.csv',
    {
      schema: {
        tags: ['SGIA y Evaluador IA'],
        summary: 'Exporta la bitácora inmutable SHA-256 en CSV (UTF-8 con BOM)',
        response: { 200: z.string(), 401: errores[401], 403: errores[403] },
      },
    },
    async (_, reply) => {
      const csv = await exportarBitacoraCsv(app.db);
      reply.header('content-type', 'text/csv; charset=utf-8');
      reply.header('content-disposition', 'attachment; filename="bitacora_gobierno_tecnificate.csv"');
      return csv;
    },
  );
}
