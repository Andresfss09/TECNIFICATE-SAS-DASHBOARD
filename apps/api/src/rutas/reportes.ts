/** Informe en PDF del corte: lo que se lleva a un comité o se adjunta a un acta. */
import { nombreEscenario } from '@tecnificate/engine';
import type { App } from '../app.js';
import { listarHistorial } from '../auditoria/registro.js';
import { paramTablero } from '../esquemas/comunes.js';
import { z } from '../esquemas/zod.js';
import { invalido } from '../errores.js';
import { obtenerEscenario, paraMotor } from '../repos/escenarios.js';
import { obtenerEstadoCompletoSgia, verificarCadenaBitacora } from '../repos/sgia.js';
import { leerTablero } from '../repos/tableros.js';
import { modeloInforme } from '../reportes/modelo.js';
import { dibujarInforme } from '../reportes/pdf.js';
import { errores } from './comun.js';

const lista = (patron: RegExp, mensaje: string) =>
  z
    .string()
    .regex(patron, mensaje)
    .transform((v) => (v ? v.split(',') : []));

export const consultaInforme = z.object({
  mes: z.coerce.number().int().min(0).max(36).optional().describe('Mes de corte (0 a 36). Por defecto, el mes actual del plan.'),
  ciclo: z.coerce
    .number()
    .refine((v) => [1, 3, 4, 6].includes(v), 'El ciclo debe ser 1, 3, 4 o 6 meses')
    .default(1),
  escenario: z.string().default('plan').describe('plan, pes, opt o el id de un escenario guardado'),
  ritmo: z.coerce.number().min(10).max(300).optional().describe('Ajuste del simulador sobre el escenario'),
  retraso: z.coerce.number().int().min(0).max(36).optional(),
  efectividad: z.coerce.number().min(0).max(200).optional(),
  sobrecosto: z.coerce.number().min(0).max(300).optional(),
  exigencia: z.coerce.number().min(10).max(300).optional().describe('Exigencia de las metas simulada (%)'),
  sinFases: lista(/^$|^[1-4](,[1-4])*$/, 'Use números de fase separados por comas, por ejemplo 3,4').optional().describe('Fases sin financiar, por ejemplo 3,4'),
  sinProyectos: lista(/^$|^[A-Za-z0-9_-]{1,12}(,[A-Za-z0-9_-]{1,12})*$/, 'Use códigos de proyecto separados por comas').optional().describe('Proyectos sin financiar, por ejemplo PY3'),
});

const nombreArchivo = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 50) || 'tablero';

export function rutasReportes(app: App): void {
  app.get(
    '/tableros/:tableroId/informe.pdf',
    {
      schema: {
        tags: ['Reportes'],
        summary: 'Informe de gobierno de TI en PDF',
        description:
          'Resumen para la dirección, alertas, Balanced Scorecard, madurez e ISO/IEC 38500, portafolio, plan de acción, riesgos y rendición de cuentas (con los últimos cambios del historial), para un mes de corte y un escenario. ' +
          'Acepta los mismos ajustes del simulador de la interfaz, así el informe muestra exactamente lo que se está viendo.',
        params: paramTablero,
        querystring: consultaInforme,
        response: { 200: z.any().describe('Archivo PDF'), ...errores },
      },
    },
    async (req, reply) => {
      const q = req.query;
      const { info, tablero } = await leerTablero(app.db, req.params.tableroId);
      const guardado = await obtenerEscenario(app.db, req.params.tableroId, q.escenario);
      const base = paraMotor(guardado);
      for (const codigo of q.sinProyectos ?? []) {
        if (!tablero.proyectos.some((p) => p.id === codigo)) throw invalido(`El proyecto ${codigo} no existe en este tablero.`, [{ campo: 'sinProyectos', mensaje: 'Código no encontrado.' }]);
      }
      const ajustado =
        q.ritmo != null || q.retraso != null || q.efectividad != null || q.sobrecosto != null || q.exigencia != null || (q.sinFases?.length ?? 0) > 0 || (q.sinProyectos?.length ?? 0) > 0;
      const escenario = {
        ...base,
        ritmo: q.ritmo ?? base.ritmo,
        retraso: q.retraso ?? base.retraso,
        efectividad: q.efectividad ?? base.efectividad,
        sobrecosto: q.sobrecosto ?? base.sobrecosto,
        fases: { ...base.fases, ...Object.fromEntries((q.sinFases ?? []).map((f) => [Number(f), false])) },
        proyectos: { ...base.proyectos, ...Object.fromEntries((q.sinProyectos ?? []).map((p) => [p, false])) },
      };
      const tableroCalculo = q.exigencia == null ? tablero : { ...tablero, parametros: { ...tablero.parametros, exigenciaMetas: q.exigencia } };
      const [historial, sgia, cadenaSgia] = await Promise.all([
        listarHistorial(app.db, { tableroId: info.id, tipo: 'cambio', limite: 12 }),
        obtenerEstadoCompletoSgia(app.db),
        verificarCadenaBitacora(app.db),
      ]);
      const usuario = req.sesion!.usuario;
      const modelo = modeloInforme({
        info,
        tablero: tableroCalculo,
        tableroGuardado: tablero,
        escenario,
        nombreEscenario: guardado.predefinido ? nombreEscenario(base) : guardado.nombre,
        simulado: ajustado,
        mes: q.mes,
        ciclo: q.ciclo,
        ahora: app.ahora(),
        autor: { nombre: usuario.nombre, rol: usuario.rol },
        historial: historial.entradas,
        sgia,
        cadenaSgia,
      });
      const pdf = await dibujarInforme(modelo);
      return reply
        .type('application/pdf')
        .header('content-disposition', `attachment; filename="informe-${nombreArchivo(info.nombre)}-mes-${modelo.corte.mes}.pdf"`)
        .send(pdf);
    },
  );
}
