/**
 * Esquema de un tablero completo (el formato del motor) y la revisión de sus
 * referencias internas. Se usa al importar y al reemplazar el contenido.
 */
import type { Tablero } from '@tecnificate/engine';
import type { DetalleError } from '../errores.js';
import { codigo, entero, mes, mesPlan, texto, textoNoVacio } from './comunes.js';
import { z } from './zod.js';

const fechaEval = z.string().regex(/^$|^\d{4}-\d{2}(-\d{2})?$/, 'Use AAAA-MM o AAAA-MM-DD');

export const esquemaIndicador = z
  .object({
    id: codigo,
    perspectiva: z.enum(['F', 'C', 'P', 'A']),
    objetivo: textoNoVacio,
    indicador: textoNoVacio,
    formula: texto,
    frecuencia: texto,
    fuente: texto,
    responsable: texto,
    lineaBase: z.number().nullable(),
    meta: z.number().nullable(),
    plazoMeses: mesPlan,
    unidad: z.string().max(12),
    decimales: entero(0, 3),
    iniciativa: texto,
    causa: texto,
    impulsores: z.array(z.object({ accionId: codigo, peso: z.number().min(0).max(100) }).strict()).max(20),
    calculo: z.literal('bc').optional(),
    simulacion: z.object({ base: z.number(), relativa: z.boolean().optional() }).strict().optional(),
    metaTexto: texto.optional(),
    nota: texto.optional(),
    textoRelativo: texto.optional(),
  })
  .strict();

export const esquemaAccion = z
  .object({
    id: codigo,
    nombre: textoNoVacio,
    fase: entero(1, 4),
    criterioId: codigo,
    responsable: texto,
    lider: texto,
    inicio: mesPlan,
    fin: mesPlan,
    indicadorSeguimiento: texto,
    avanceReal: z.number().min(0).max(100).nullable(),
  })
  .strict()
  .refine((a) => a.inicio <= a.fin, { message: 'La acción no puede terminar antes de empezar', path: ['fin'] });

export const esquemaProyecto = z
  .object({
    id: codigo,
    nombre: textoNoVacio,
    corto: textoNoVacio,
    costo: z.number().min(0).max(1e9),
    beneficio: z.number().min(0).max(1e9),
    inicio: mesPlan,
    fin: mesPlan,
    descripcion: texto,
    impactos: z.array(entero(0, 10)).max(20),
  })
  .strict()
  .refine((p) => p.inicio <= p.fin, { message: 'El proyecto no puede terminar antes de empezar', path: ['fin'] });

export const esquemaObjetivo = z.object({ nombre: textoNoVacio, corto: textoNoVacio, peso: entero(1, 10) }).strict();

export const esquemaCriterio = z
  .object({
    id: codigo,
    dimension: textoNoVacio,
    nombre: textoNoVacio,
    nivelActual: z.number().min(0).max(5),
    nivelMeta: z.number().min(0).max(5),
    riesgo: entero(1, 3),
    principioIso: z.enum(['RES', 'EST', 'ADQ', 'REN', 'CON', 'HUM']),
    accionesIds: z.array(codigo).max(20),
    vinculoSupuesto: z.boolean(),
    evidencia: texto,
  })
  .strict();

export const esquemaEvaluacion = z
  .object({
    nombre: textoNoVacio,
    fecha: fechaEval,
    mes,
    puntajes: z.array(entero(0, 10)).length(40, 'El diagnóstico tiene exactamente 40 enunciados'),
  })
  .strict();

export const esquemaRiesgo = z
  .object({ nombre: textoNoVacio, respuesta: texto, probabilidad: entero(1, 3), impacto: entero(1, 3) })
  .strict();

export const esquemaParametros = z
  .object({
    umbralNormal: z.number().min(10).max(100),
    umbralModerado: z.number().min(5).max(95),
    efectoCausal: z.number().min(0).max(100),
    objetivoEnunciado: entero(0, 10),
    simularLineasBase: z.boolean(),
    lente: z.enum(['ritmo', 'final']),
    exigenciaMetas: z.number().min(10).max(300),
    accionMedicion: z.union([codigo, z.literal('')]),
  })
  .strict();

const umbralesCoherentes = (p: { umbralNormal: number; umbralModerado: number }) => p.umbralNormal >= p.umbralModerado + 5;
const mensajeUmbrales = { message: 'El umbral normal debe ser al menos 5 puntos mayor que el moderado', path: ['umbralNormal'] };

export const esquemaPesos = z
  .object({ F: z.number().min(0).max(100), C: z.number().min(0).max(100), P: z.number().min(0).max(100), A: z.number().min(0).max(100) })
  .strict();

export const esquemaTablero = z
  .object({
    version: z.number().int().min(1),
    meta: z
      .object({
        inicio: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use el formato AAAA-MM, por ejemplo 2026-11'),
        mesActual: mes.nullable(),
        horizonte: entero(1, 36),
      })
      .strict(),
    parametros: esquemaParametros.refine(umbralesCoherentes, mensajeUmbrales),
    pesos: esquemaPesos,
    indicadores: z.array(esquemaIndicador).min(1).max(100),
    mediciones: z.array(z.object({ indicadorId: codigo, mes, valor: z.number() }).strict()).max(5000),
    acciones: z.array(esquemaAccion).max(200),
    proyectos: z.array(esquemaProyecto).max(50),
    objetivos: z.array(esquemaObjetivo).max(20),
    criterios: z.array(esquemaCriterio).max(100),
    evaluaciones: z.array(esquemaEvaluacion).min(1, 'Hace falta al menos la evaluación de línea base').max(37),
    riesgos: z.array(esquemaRiesgo).max(200),
  })
  .strict();

/**
 * Revisa que todo lo que el tablero referencia exista y no esté repetido.
 * El esquema de la base también lo exige; revisarlo antes permite decir exactamente
 * qué falla y dónde, en vez de devolver el primer error de PostgreSQL.
 */
export function problemasIntegridad(t: Tablero): DetalleError[] {
  const P: DetalleError[] = [];
  const unicos = (lista: { id: string }[], campo: string) => {
    const vistos = new Set<string>();
    lista.forEach((x, i) => {
      if (vistos.has(x.id)) P.push({ campo: `${campo}[${i}].id`, mensaje: `El código ${x.id} está repetido.` });
      vistos.add(x.id);
    });
    return vistos;
  };
  const acciones = unicos(t.acciones, 'acciones');
  const criterios = unicos(t.criterios, 'criterios');
  const indicadores = unicos(t.indicadores, 'indicadores');
  unicos(t.proyectos, 'proyectos');
  const calculados = new Set(t.indicadores.filter((k) => k.calculo).map((k) => k.id));

  t.indicadores.forEach((k, i) => {
    if (k.calculo && k.impulsores.length) {
      P.push({ campo: `indicadores[${i}].impulsores`, mensaje: `${k.id} se calcula con los proyectos del PETI y no lleva acciones.` });
    }
    const vistas = new Set<string>();
    k.impulsores.forEach((d, j) => {
      if (!acciones.has(d.accionId)) P.push({ campo: `indicadores[${i}].impulsores[${j}].accionId`, mensaje: `La acción ${d.accionId} no existe.` });
      if (vistas.has(d.accionId)) P.push({ campo: `indicadores[${i}].impulsores[${j}].accionId`, mensaje: `La acción ${d.accionId} aparece dos veces en ${k.id}.` });
      vistas.add(d.accionId);
    });
  });
  t.acciones.forEach((a, i) => {
    if (!criterios.has(a.criterioId)) P.push({ campo: `acciones[${i}].criterioId`, mensaje: `El criterio ${a.criterioId} no existe.` });
  });
  t.criterios.forEach((c, i) => {
    const vistas = new Set<string>();
    c.accionesIds.forEach((a, j) => {
      if (!acciones.has(a)) P.push({ campo: `criterios[${i}].accionesIds[${j}]`, mensaje: `La acción ${a} no existe.` });
      if (vistas.has(a)) P.push({ campo: `criterios[${i}].accionesIds[${j}]`, mensaje: `La acción ${a} aparece dos veces en ${c.id}.` });
      vistas.add(a);
    });
  });
  if (t.parametros.accionMedicion && !acciones.has(t.parametros.accionMedicion)) {
    P.push({ campo: 'parametros.accionMedicion', mensaje: `La acción ${t.parametros.accionMedicion} no existe.` });
  }
  const medidas = new Set<string>();
  t.mediciones.forEach((m, i) => {
    if (!indicadores.has(m.indicadorId)) P.push({ campo: `mediciones[${i}].indicadorId`, mensaje: `El indicador ${m.indicadorId} no existe.` });
    else if (calculados.has(m.indicadorId)) P.push({ campo: `mediciones[${i}].indicadorId`, mensaje: `${m.indicadorId} se calcula y no admite mediciones.` });
    const clave = `${m.indicadorId}@${m.mes}`;
    if (medidas.has(clave)) P.push({ campo: `mediciones[${i}]`, mensaje: `Hay dos mediciones de ${m.indicadorId} en el mes ${m.mes}.` });
    medidas.add(clave);
  });
  const meses = new Set<number>();
  t.evaluaciones.forEach((e, i) => {
    if (meses.has(e.mes)) P.push({ campo: `evaluaciones[${i}].mes`, mensaje: `Hay dos evaluaciones en el mes ${e.mes}.` });
    meses.add(e.mes);
  });
  t.proyectos.forEach((p, i) => {
    if (p.impactos.length !== t.objetivos.length) {
      P.push({ campo: `proyectos[${i}].impactos`, mensaje: `${p.id} tiene ${p.impactos.length} impactos y hay ${t.objetivos.length} objetivos estratégicos.` });
    }
  });
  if (t.meta.mesActual != null && t.meta.mesActual > t.meta.horizonte) {
    P.push({ campo: 'meta.mesActual', mensaje: 'El mes actual no puede pasar del horizonte del plan.' });
  }
  return P;
}
