/**
 * Construcción de la aplicación: Fastify, validación con Zod, documentación OpenAPI,
 * sesión y permisos por rol, manejo uniforme de errores y registro de las rutas bajo /api/v1.
 */
import cookie from '@fastify/cookie';
import estaticos from '@fastify/static';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import Fastify, { type FastifyBaseLogger, type FastifyError, type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import {
  hasZodFastifySchemaValidationErrors,
  isResponseSerializationError,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Db } from './db/cliente.js';
import { ErrorApi, invalido, noAutenticado, prohibido, traducirErrorPostgres, type DetalleError } from './errores.js';
import { validarSesion, type ContextoSesion } from './repos/usuarios.js';
import { rutasAcciones } from './rutas/acciones.js';
import { COOKIE_SESION, rutasAuth, tokenDe } from './rutas/auth.js';
import { rutasHistorial } from './rutas/historial.js';
import { rutasUsuarios } from './rutas/usuarios.js';
import { rutasCalculos } from './rutas/calculos.js';
import { rutasCriterios } from './rutas/criterios.js';
import { rutasEscenarios } from './rutas/escenarios.js';
import { rutasEvaluaciones } from './rutas/evaluaciones.js';
import { rutasIndicadores } from './rutas/indicadores.js';
import { rutasMediciones } from './rutas/mediciones.js';
import { rutasProyectos } from './rutas/proyectos.js';
import { rutasReportes } from './rutas/reportes.js';
import { rutasEventos } from './rutas/eventos.js';
import { rutasExcel } from './rutas/excel.js';
import { rutasRiesgos } from './rutas/riesgos.js';
import { rutasSistema } from './rutas/sistema.js';
import { rutasSgia } from './rutas/sgia.js';
import { rutasTableros } from './rutas/tableros.js';
import { LimiteIntentos } from './seguridad/limite.js';
import { ROLES, quienesPueden, tienePermiso } from './seguridad/permisos.js';
import { camposSinPermiso, claveRuta, POLITICA, type Regla } from './seguridad/politica.js';

export const VERSION_API = '1.0.1';
export const PREFIJO = '/api/v1';

export interface OpcionesApp {
  db: Db;
  /** Reloj para calcular el mes actual del plan; las pruebas lo fijan. */
  ahora?: () => Date;
  /** Registro de peticiones (pino). `false` lo apaga. */
  registro?: boolean | { level: string };
  /** Publicar la documentación interactiva en /docs. */
  documentacion?: boolean;
  /** Carpeta con la interfaz web compilada (apps/web/dist). Si existe, se sirve en la raíz. */
  web?: string | null;
  /** Orígenes permitidos para CORS cuando el frontend corre en otro dominio (p. ej. Vercel). */
  corsOrigen?: string[];
  /** Intentos fallidos de inicio de sesión permitidos por IP en la ventana (por defecto 20 en 15 minutos). */
  limiteIngreso?: { maximo: number; ventanaMs: number };
  /**
   * Confiar en las cabeceras X-Forwarded-* del proxy que tiene delante. Sin esto,
   * detrás de un proxy todas las peticiones parecen venir de él y la cookie de sesión
   * no se marca Secure aunque el navegador use HTTPS.
   */
  confiarEnProxy?: boolean;
}

declare module 'fastify' {
  interface FastifyInstance {
    db: Db;
    ahora: () => Date;
    limiteIngreso: LimiteIntentos;
  }
  interface FastifyRequest {
    /** La sesión de quien hace la petición, o null si no inició sesión. */
    sesion: ContextoSesion | null;
  }
  interface FastifyContextConfig {
    /** Regla de acceso de la ruta, tomada de seguridad/politica.ts al arrancar. */
    acceso?: Regla;
  }
}

/** Texto de la regla para la documentación OpenAPI. */
function describirRegla(regla: Regla): string {
  if (regla === 'publica') return '**Acceso:** público, sin sesión.';
  if (regla === 'sesion') return '**Acceso:** cualquier sesión iniciada.';
  let t = `**Acceso:** permiso \`${regla.permiso}\` (${quienesPueden(regla.permiso)}).`;
  if (regla.campos) {
    const extra = Object.entries(regla.campos).filter(([, p]) => p !== regla.permiso);
    t += ' Algunos campos exigen más: ' + extra.map(([c, p]) => `${c === '*' ? 'los demás campos' : `\`${c}\``} → \`${p}\` (${quienesPueden(p)})`).join('; ') + '.';
  }
  return t;
}

export type App = FastifyInstance<any, any, any, FastifyBaseLogger, ZodTypeProvider>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Lee la revisión que el cliente cree tener, de la cabecera `If-Match: "7"`. */
export function revisionEsperada(req: FastifyRequest): number | undefined {
  const h = req.headers['if-match'];
  if (h == null || h === '' || h === '*') return undefined;
  const m = /^\s*(?:W\/)?"?(\d+)"?\s*$/.exec(String(h));
  if (!m) throw invalido('La cabecera If-Match debe traer la revisión del tablero, por ejemplo "7".', [{ campo: 'If-Match', mensaje: 'Formato no válido.' }]);
  return Number(m[1]);
}

/** Pone la revisión del tablero en la cabecera ETag de la respuesta. */
export function ponerRevision(reply: FastifyReply, revision: number): void {
  reply.header('etag', `"${revision}"`);
}

function cuerpoError(codigo: ErrorApi['codigo'], mensaje: string, detalles?: DetalleError[]) {
  return { error: detalles?.length ? { codigo, mensaje, detalles } : { codigo, mensaje } };
}

/** Ruta legible de un campo: `/impulsores/1/accionId` → `impulsores[1].accionId` */
export function rutaCampo(instancePath: string): string {
  return instancePath
    .split('/')
    .filter(Boolean)
    .reduce((acc, p) => (/^\d+$/.test(p) ? `${acc}[${p}]` : acc ? `${acc}.${p}` : p), '');
}

export async function construirApp(o: OpcionesApp): Promise<App> {
  const app = Fastify({
    logger: o.registro === undefined ? false : o.registro,
    bodyLimit: 2 * 1024 * 1024,
    trustProxy: o.confiarEnProxy ?? false,
    /* Rutas sin barra final y sin distinguir /Tableros de /tableros */
    routerOptions: { ignoreTrailingSlash: true },
  }).withTypeProvider<ZodTypeProvider>();

  /* La API solo recibe JSON: cualquier otro tipo de cuerpo responde 415 */
  app.removeContentTypeParser('text/plain');
  app.decorate('db', o.db);
  app.decorate('ahora', o.ahora ?? (() => new Date()));
  const conWeb = !!o.web && existsSync(join(o.web, 'index.html'));
  app.decorate('limiteIngreso', new LimiteIntentos(o.limiteIngreso?.maximo, o.limiteIngreso?.ventanaMs));
  app.decorateRequest('sesion', null);
  await app.register(cookie);

  const origenes = o.corsOrigen ?? [];
  const origenPermitido = (req: FastifyRequest): string | null => {
    if (!origenes.length) return null;
    const orig = req.headers.origin;
    if (!orig) return origenes.includes('*') ? '*' : null;
    if (origenes.includes('*') || origenes.includes(orig)) return orig;
    return null;
  };
  if (origenes.length) {
    app.addHook('onRequest', async (req, reply) => {
      const orig = origenPermitido(req);
      if (orig) {
        reply.header('access-control-allow-origin', orig);
        reply.header('vary', 'Origin');
        reply.header('access-control-expose-headers', 'ETag');
      }
    });
    app.options('*', async (req, reply) => {
      const orig = origenPermitido(req);
      if (orig) {
        reply.header('access-control-allow-origin', orig);
        reply.header('vary', 'Origin');
        reply.header('access-control-allow-methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
        reply.header('access-control-allow-headers', 'Content-Type, Authorization, If-Match');
        reply.header('access-control-expose-headers', 'ETag');
        reply.header('access-control-max-age', '600');
      }
      return reply.status(204).send();
    });
  }

  /* Cabeceras de seguridad. Las respuestas de la API no se guardan en cachés: traen datos de una sesión */
  app.addHook('onSend', async (req, reply) => {
    reply.header('x-content-type-options', 'nosniff');
    reply.header('referrer-policy', 'no-referrer');
    if (req.url.startsWith(`${PREFIJO}/`)) {
      reply.header('cache-control', 'no-store');
      reply.header('x-frame-options', 'DENY');
      reply.header('content-security-policy', "default-src 'none'; frame-ancestors 'none'");
    } else if (conWeb && !req.url.startsWith('/docs')) {
      /* La interfaz: solo carga código, estilos y fuentes de este mismo servidor */
      reply.header('x-frame-options', 'DENY');
      reply.header(
        'content-security-policy',
        "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
      );
    }
  });
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  if (o.documentacion !== false) {
    await app.register(swagger, {
      openapi: {
        info: {
          title: 'API del tablero de gobierno de TI · TECNIFICATE S.A.S.',
          description:
            'Datos del Balanced Scorecard de TI, madurez digital, portafolio del PETI y riesgos, con los cálculos del motor. ' +
            'Cada cambio aumenta la revisión del tablero (cabecera ETag); envíela en If-Match para no pisar cambios de otra persona.\n\n' +
            'Inicie sesión con POST /api/v1/auth/sesion y use el token con el botón Authorize. Hay tres roles: el CIO gobierna, ' +
            'el gerente gestiona y el analista monitorea; cada operación indica qué permiso necesita. Todo cambio queda en el historial con su autor.',
          version: VERSION_API,
        },
        components: {
          securitySchemes: {
            token: { type: 'http', scheme: 'bearer', description: 'El token que devuelve POST /api/v1/auth/sesion' },
            cookie: { type: 'apiKey', in: 'cookie', name: COOKIE_SESION, description: 'La cookie que deja POST /api/v1/auth/sesion (navegador)' },
          },
        },
        security: [{ token: [] }, { cookie: [] }],
        tags: [
          { name: 'Sistema', description: 'Estado del servicio y contenido de referencia' },
          { name: 'Sesión', description: 'Iniciar y cerrar sesión, contraseña propia, roles y permisos' },
          { name: 'Usuarios', description: 'Administración de accesos (CIO)' },
          { name: 'Historial', description: 'Quién cambió qué y cuándo' },
          { name: 'Tableros', description: 'Crear, importar, exportar y configurar tableros' },
          { name: 'Indicadores', description: 'Objetivos del BSC y sus indicadores' },
          { name: 'Mediciones', description: 'Valores reales de los indicadores' },
          { name: 'Plan de acción', description: 'Acciones del plan' },
          { name: 'Portafolio', description: 'Proyectos del PETI y método Cassidy' },
          { name: 'Madurez', description: 'Criterios del modelo de madurez' },
          { name: 'Diagnóstico BSC', description: 'Evaluaciones de los 40 enunciados' },
          { name: 'Riesgos', description: 'Riesgos del plan' },
          { name: 'Escenarios', description: 'Escenarios de simulación guardados' },
          { name: 'Cálculos', description: 'Resultados del motor: corte mensual, series, alertas y simulación' },
          { name: 'Reportes', description: 'Informe en PDF del corte' },
          { name: 'Excel', description: 'Plantilla e importación de mediciones y avances desde Excel' },
        ],
      },
      transform: jsonSchemaTransform,
    });
    await app.register(swaggerUi, { routePrefix: '/docs', uiConfig: { docExpansion: 'list', defaultModelsExpandDepth: 0 } });
  }

  app.setErrorHandler((error: FastifyError, req, reply) => {
    if (error instanceof ErrorApi) {
      if (error.cabeceras) reply.headers(error.cabeceras);
      return reply.status(error.estado).send(cuerpoError(error.codigo, error.message, error.detalles));
    }
    if (hasZodFastifySchemaValidationErrors(error)) {
      const donde = { body: 'el cuerpo', params: 'la ruta', querystring: 'la consulta', headers: 'las cabeceras' }[error.validationContext ?? 'body'] ?? 'la petición';
      const detalles = error.validation.flatMap((v) => {
        const campo = rutaCampo(v.instancePath ?? '');
        const claves = (v.params as { keys?: string[] }).keys;
        if (v.keyword === 'unrecognized_keys' && claves?.length) {
          return claves.map((k) => ({ campo: campo ? `${campo}.${k}` : k, mensaje: 'Campo no reconocido: revise cómo está escrito.' }));
        }
        return [{ campo: campo || '(todo el objeto)', mensaje: v.message ?? 'Valor no válido' }];
      });
      return reply.status(400).send(cuerpoError('validacion', `Hay datos no válidos en ${donde}.`, detalles));
    }
    const traducido = traducirErrorPostgres(error);
    if (traducido) return reply.status(traducido.estado).send(cuerpoError(traducido.codigo, traducido.message, traducido.detalles));
    if (error.code === 'FST_ERR_CTP_INVALID_JSON_BODY' || error.code === 'FST_ERR_CTP_EMPTY_JSON_BODY') {
      return reply.status(400).send(cuerpoError('validacion', 'El cuerpo de la petición no es JSON válido.'));
    }
    if (error.code === 'FST_ERR_CTP_INVALID_MEDIA_TYPE') {
      return reply.status(415).send(cuerpoError('validacion', 'Envíe el cuerpo como JSON, con la cabecera Content-Type: application/json.'));
    }
    if (error.code === 'FST_ERR_CTP_BODY_TOO_LARGE') {
      return reply.status(413).send(cuerpoError('validacion', 'El cuerpo de la petición pasa del límite de 2 MB.'));
    }
    if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
      return reply.status(error.statusCode).send(cuerpoError(error.statusCode === 404 ? 'no-encontrado' : 'validacion', error.message));
    }
    if (isResponseSerializationError(error)) req.log.error({ err: error, detalles: error.cause }, 'La respuesta no cumple su esquema');
    else req.log.error({ err: error }, 'Error no controlado');
    return reply.status(500).send(cuerpoError('interno', 'Ocurrió un error interno. Revise el registro del servidor.'));
  });

  /* Rutas de la interfaz (/t/…/resumen, /usuarios…): las resuelve el navegador, así que se responde index.html */
  const esPaginaWeb = (req: FastifyRequest) =>
    conWeb && (req.method === 'GET' || req.method === 'HEAD') && !req.url.startsWith('/api/') && !req.url.startsWith('/docs') && !/\.[a-z0-9]{2,5}(\?|$)/i.test(req.url);
  app.setNotFoundHandler((req, reply) => {
    if (esPaginaWeb(req)) return reply.header('cache-control', 'no-cache').type('text/html; charset=utf-8').sendFile('index.html');
    return reply.status(404).send(cuerpoError('no-encontrado', `La ruta ${req.method} ${req.url.split('?')[0]} no existe. La documentación está en /docs.`));
  });

  const informacion = async () => ({
    nombre: 'API del tablero de gobierno de TI · TECNIFICATE S.A.S.',
    version: VERSION_API,
    api: '/api/v1',
    documentacion: o.documentacion === false ? null : '/docs',
    web: conWeb ? '/' : null,
  });
  if (conWeb) {
    await app.register(estaticos, {
      root: o.web!,
      prefix: '/',
      wildcard: false,
      /* Los archivos de assets/ llevan un hash en el nombre: se pueden guardar en caché para siempre */
      setHeaders: (res, ruta) => res.header('cache-control', /[\\/]assets[\\/]/.test(ruta) ? 'public, max-age=31536000, immutable' : 'no-cache'),
    });
    app.get('/api', { schema: { hide: true } }, informacion);
  } else {
    app.get('/', { schema: { hide: true } }, informacion);
  }

  await app.register(
    async (api) => {
      const a = api as unknown as App;

      /* Al registrar cada ruta: buscar su regla de acceso. Sin regla, la aplicación no arranca */
      api.addHook('onRoute', (r) => {
        const ruta = r.url.slice(PREFIJO.length) || '/';
        const metodos = Array.isArray(r.method) ? r.method : [r.method];
        const reglas = metodos.map((m) => POLITICA[claveRuta(m, ruta)]);
        const regla = reglas[0];
        if (!regla || reglas.some((x) => x !== regla)) {
          throw new Error(`La ruta ${metodos.join(',')} ${ruta} no tiene una regla de acceso en src/seguridad/politica.ts. Agréguela: ninguna ruta queda abierta por omisión.`);
        }
        r.config = { ...(r.config ?? {}), acceso: regla };
        const esquema = r.schema as { description?: string; security?: unknown[]; marcado?: boolean } | undefined;
        if (esquema && !esquema.marcado) {
          esquema.marcado = true;
          esquema.description = [esquema.description, describirRegla(regla)].filter(Boolean).join('\n\n');
          if (regla === 'publica') esquema.security = [];
        }
      });

      /* En cada petición, antes de leer el cuerpo: sesión, contraseña temporal y permiso del rol */
      api.addHook('onRequest', async (req) => {
        const regla = req.routeOptions.config.acceso;
        if (!regla) return; /* ruta inexistente: responde 404 */
        const token = tokenDe(req);
        if (token) req.sesion = await validarSesion(o.db, token, app.ahora());
        if (regla === 'publica') return;
        if (!req.sesion) throw noAutenticado(token ? 'La sesión venció o fue cerrada. Inicie sesión de nuevo.' : 'Inicie sesión para continuar.');
        if (regla === 'sesion') return;
        const { usuario } = req.sesion;
        if (usuario.debeCambiarClave) throw prohibido('Debe cambiar su contraseña temporal antes de continuar (PUT /api/v1/auth/clave).');
        if (!tienePermiso(usuario.rol, regla.permiso)) {
          throw prohibido(`Su rol (${ROLES[usuario.rol].nombre}) no permite esta operación: requiere el permiso ${regla.permiso}, que tienen ${quienesPueden(regla.permiso)}.`);
        }
      });

      /* Después de validar el cuerpo: campos que exigen un permiso mayor que el de la ruta */
      api.addHook('preHandler', async (req) => {
        const regla = req.routeOptions.config.acceso;
        if (!req.sesion || !regla || typeof regla !== 'object' || !regla.campos) return;
        const { rol } = req.sesion.usuario;
        const faltan = camposSinPermiso(regla, req.body, (p) => tienePermiso(rol, p));
        if (faltan.length) {
          throw new ErrorApi(
            'prohibido',
            `Su rol (${ROLES[rol].nombre}) no puede cambiar ${faltan.length === 1 ? 'este campo' : 'estos campos'}.`,
            faltan.map((f) => ({ campo: f.campo, mensaje: `Requiere el permiso ${f.permiso} (${quienesPueden(f.permiso)}).` })),
          );
        }
      });

      for (const registrar of [
        rutasSistema,
        rutasAuth,
        rutasUsuarios,
        rutasHistorial,
        rutasTableros,
        rutasIndicadores,
        rutasMediciones,
        rutasAcciones,
        rutasProyectos,
        rutasCriterios,
        rutasEvaluaciones,
        rutasRiesgos,
        rutasEscenarios,
        rutasCalculos,
        rutasEventos,
        rutasReportes,
        rutasExcel,
        rutasSgia,
      ]) {
        registrar(a);
      }
    },
    { prefix: PREFIJO },
  );
  return app;
}
