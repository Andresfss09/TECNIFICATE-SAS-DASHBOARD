/** Historial: quién cambió qué, cuándo y con qué valores. */
import type { App } from '../app.js';
import { listarHistorial } from '../auditoria/registro.js';
import { paramTablero } from '../esquemas/comunes.js';
import { consultaHistorial, paginaHistorial } from '../esquemas/usuarios.js';
import { z } from '../esquemas/zod.js';
import { prohibido } from '../errores.js';
import { infoTablero } from '../repos/tableros.js';
import { tienePermiso } from '../seguridad/permisos.js';
import { errores } from './comun.js';

export function rutasHistorial(app: App): void {
  app.get(
    '/tableros/:tableroId/historial',
    {
      schema: {
        tags: ['Historial'],
        summary: 'Historial de cambios de un tablero',
        description: 'De lo más reciente a lo más antiguo. Cada entrada trae quién hizo el cambio, con qué rol, y el valor de antes y de después de cada campo.',
        params: paramTablero,
        querystring: consultaHistorial,
        response: { 200: paginaHistorial, ...errores },
      },
    },
    async (req) => {
      await infoTablero(app.db, req.params.tableroId);
      const verIp = tienePermiso(req.sesion!.usuario.rol, 'seguridad:leer');
      const r = await listarHistorial(app.db, { ...req.query, usuarioId: req.query.usuario, tableroId: req.params.tableroId, tipo: 'cambio' });
      return { ...r, entradas: r.entradas.map((e) => (verIp ? e : { ...e, ip: '' })) };
    },
  );

  app.get(
    '/historial',
    {
      schema: {
        tags: ['Historial'],
        summary: 'Historial de toda la aplicación',
        description:
          'Incluye los tableros eliminados (su contenido queda en la entrada de eliminación). Los eventos de seguridad (`tipo=seguridad`: inicios de sesión, usuarios, contraseñas) solo los ve quien tenga el permiso seguridad:leer.',
        querystring: consultaHistorial.extend({
          tipo: z.enum(['cambio', 'seguridad']).optional(),
          tablero: z.uuid().optional().describe('Solo las entradas de este tablero'),
        }),
        response: { 200: paginaHistorial, ...errores },
      },
    },
    async (req) => {
      const verSeguridad = tienePermiso(req.sesion!.usuario.rol, 'seguridad:leer');
      if (req.query.tipo === 'seguridad' && !verSeguridad) {
        throw prohibido('Los eventos de seguridad solo los ve el CIO (permiso seguridad:leer).');
      }
      const r = await listarHistorial(app.db, {
        ...req.query,
        usuarioId: req.query.usuario,
        tableroId: req.query.tablero,
        tipo: verSeguridad ? req.query.tipo : 'cambio',
      });
      return { ...r, entradas: r.entradas.map((e) => (verSeguridad ? e : { ...e, ip: '' })) };
    },
  );
}
