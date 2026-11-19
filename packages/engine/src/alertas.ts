import { REFERENCIA } from './datos/referencia.js';
import { conteo, estadoAccion, exposicion, extensionAccion, nombreNivel, prioridades } from './derivados.js';
import { ETIQUETA_ESTADO, formatoIndicador, nf, sg } from './formato.js';
import type { Alerta, Cambio, Hito, Referencia, Resultado, Severidad, Tablero } from './tipos.js';
import { EPS } from './util.js';

const ORDEN: Record<Severidad, number> = { crit: 0, mod: 1, info: 2, ok: 3 };

/**
 * Alertas para la dirección en un mes de corte, de la más grave a la menos grave.
 * Cada regla mira una parte distinta del gobierno de TI: medición, cumplimiento,
 * coherencia del plan, presupuesto, retorno, ejecución, riesgo y madurez.
 */
export function alertas(tablero: Tablero, R: Resultado, mes: number, referencia: Referencia = REFERENCIA): Alerta[] {
  const D = tablero;
  const t = mes;
  const A: Alerta[] = [];
  const b = R.presupuesto[t]!;
  const bs = R.bsc[t]!;
  const c = conteo(D, R, t);
  const P = D.parametros;

  if (bs.porcentaje < 41) {
    const min = Math.min(...bs.elementos);
    A.push({
      severidad: 'crit',
      codigo: 'bsc-critico',
      titulo: `Diagnóstico BSC en nivel crítico (${nf(bs.porcentaje, 1)} %)`,
      detalle: `El punto más débil es ${referencia.elementosBsc[bs.elementos.indexOf(min)]!.nombre.toLowerCase()}, con ${min} de 100.`,
      vista: 'madurez',
      pestana: 'bsc',
    });
  }
  if (c.nd) {
    A.push({
      severidad: t > 3 ? 'crit' : 'mod',
      codigo: 'sin-linea-base',
      titulo: `${c.nd} indicadores siguen sin línea base`,
      detalle:
        R.mesMedicion >= 0
          ? `Se miden al terminar ${P.accionMedicion} (definir KPI y medir la línea base): mes ${R.mesMedicion} en este escenario.`
          : `La acción ${P.accionMedicion} no termina en este escenario, así que nunca se miden.`,
      vista: 'scorecard',
      filtroEstado: 'nd',
    });
  }
  const criticos = D.indicadores.filter((k) => R.indicadores[k.id]![t]!.estado === 'crit' && t > 0);
  if (criticos.length) {
    A.push({
      severidad: 'crit',
      codigo: 'indicadores-criticos',
      titulo: `${criticos.length} ${criticos.length === 1 ? 'indicador crítico' : 'indicadores críticos'}: ${criticos.map((k) => k.id).join(', ')}`,
      detalle:
        P.lente === 'final'
          ? `Avance por debajo del ${P.umbralModerado} % de la meta.`
          : `Van por debajo del ${P.umbralModerado} % del avance esperado para este corte.`,
      vista: 'scorecard',
      filtroEstado: 'crit',
    });
  }
  /* Coherencia del plan: metas cuyo plazo vence antes de que termine la acción que las mueve */
  const tarde = D.indicadores
    .filter((k) => k.impulsores.length && k.meta != null)
    .map((k) => {
      const fin = Math.max(...k.impulsores.map((d) => D.acciones.find((a) => a.id === d.accionId)?.fin || 0));
      return fin > k.plazoMeses ? ([k, fin] as const) : null;
    })
    .filter((x): x is NonNullable<typeof x> => x != null);
  if (tarde.length) {
    const [k, fin] = tarde[0]!;
    A.push({
      severidad: 'mod',
      codigo: 'meta-fuera-de-cronograma',
      titulo: `Metas que el cronograma no alcanza: ${tarde.map((x) => x[0].id).join(', ')}`,
      detalle: `La acción que las mueve termina después del plazo. Ejemplo: ${k.id} tiene meta a ${k.plazoMeses} meses y su acción termina en el mes ${fin}.`,
      vista: 'scorecard',
      indicadorId: k.id,
    });
  }
  const sinAccion = D.indicadores.filter((k) => !k.impulsores.length && !k.calculo);
  if (sinAccion.length) {
    A.push({
      severidad: 'mod',
      codigo: 'sin-accion',
      titulo: `${sinAccion.map((k) => k.id).join(', ')} no ${sinAccion.length === 1 ? 'tiene' : 'tienen'} acción en el plan`,
      detalle: 'Solo avanza por el efecto de otros objetivos del mapa. Asígnele una acción en Datos.',
      vista: 'scorecard',
      indicadorId: sinAccion[0]!.id,
    });
  }
  if (b.esperado > 0) {
    const dv = ((b.ejecutado - b.esperado) / b.esperado) * 100;
    if (Math.abs(dv) > 10) {
      A.push({
        severidad: Math.abs(dv) > 25 ? 'crit' : 'mod',
        codigo: 'presupuesto-desviado',
        titulo: `Ejecución del presupuesto ${sg(dv, 0)} % frente a lo esperado`,
        detalle:
          dv < 0
            ? `Se han ejecutado US$ ${nf(b.ejecutado)} y el cronograma esperaba US$ ${nf(b.esperado)}.`
            : `Se han gastado US$ ${nf(b.ejecutado)}, más de los US$ ${nf(b.esperado)} previstos para este corte.`,
        vista: 'portafolio',
      });
    }
  }
  /* La meta de beneficio/costo se lee del indicador calculado; 1,29 es el estimado del PETI */
  const metaBc = D.indicadores.find((k) => k.calculo === 'bc')?.meta ?? 1.29;
  if (!b.bcEstimado && b.bc < 1) {
    A.push({
      severidad: 'crit',
      codigo: 'bc-negativo',
      titulo: `El PETI no recupera la inversión (B/C ${nf(b.bc, 2)})`,
      detalle: `Cada dólar invertido devuelve ${nf(b.bc, 2)}. La meta es sostener ${nf(metaBc, 2)}.`,
      vista: 'portafolio',
    });
  } else if (!b.bcEstimado && b.bc < metaBc - 0.005) {
    A.push({
      severidad: 'mod',
      codigo: 'bc-bajo',
      titulo: `Beneficio/costo por debajo de la meta (${nf(b.bc, 2)})`,
      detalle: `El retorno sigue siendo positivo, pero menor que el ${nf(metaBc, 2)} estimado en el PETI.`,
      vista: 'portafolio',
    });
  }
  const atrasadas = D.acciones.filter((a) => estadoAccion(R, a.id, t).estado === 'crit');
  if (atrasadas.length) {
    A.push({
      severidad: atrasadas.length > 3 ? 'crit' : 'mod',
      codigo: 'acciones-atrasadas',
      titulo: `${atrasadas.length} ${atrasadas.length === 1 ? 'acción atrasada' : 'acciones atrasadas'} frente al plan`,
      detalle:
        atrasadas
          .slice(0, 3)
          .map((a) => a.id + ' ' + a.nombre)
          .join('; ') + (atrasadas.length > 3 ? '…' : '.'),
      vista: 'portafolio',
    });
  }
  const altos = D.riesgos.filter((r) => exposicion(r) >= 6).length;
  if (altos) {
    A.push({
      severidad: altos >= 3 ? 'mod' : 'info',
      codigo: 'riesgos-altos',
      titulo: `${altos} de ${D.riesgos.length} riesgos del plan en zona alta`,
      detalle: 'Probabilidad por impacto igual o mayor que 6. Revise las acciones de respuesta.',
      vista: 'riesgos',
    });
  }
  const pr = prioridades(D, R, t)[0];
  if (pr && pr.prioridad >= 6) {
    A.push({
      severidad: 'info',
      codigo: 'brecha-madurez',
      titulo: `Mayor brecha de madurez: ${pr.criterio.id} ${pr.criterio.nombre}`,
      detalle: `Nivel ${nf(pr.nivel, 1)} frente a meta ${pr.criterio.nivelMeta}; prioridad ${nf(pr.prioridad, 1)} (brecha por riesgo).`,
      vista: 'riesgos',
    });
  }
  if (!A.some((a) => a.severidad === 'crit')) {
    A.push({
      severidad: 'ok',
      codigo: 'sin-criticas',
      titulo: 'Sin alertas críticas en este corte',
      detalle: 'Ningún indicador, presupuesto ni diagnóstico está en zona roja.',
      vista: 'scorecard',
    });
  }
  return A.sort((x, y) => ORDEN[x.severidad] - ORDEN[y.severidad]);
}

/** Qué cambió entre el corte anterior (`mes − ciclo`) y este corte. */
export function cambios(
  tablero: Tablero,
  R: Resultado,
  mes: number,
  ciclo = 1,
  referencia: Referencia = REFERENCIA,
): Cambio[] {
  const D = tablero;
  const t = mes;
  if (t === 0) return [];
  const p = Math.max(0, t - ciclo);
  const L: Cambio[] = [];
  if (R.mesMedicion > p && R.mesMedicion <= t) {
    L.push({
      clase: 'proj',
      texto: `Se midieron las líneas base pendientes (termina ${D.parametros.accionMedicion}).`,
      etiqueta: 'Medición',
    });
  }
  for (const k of D.indicadores) {
    const a = R.indicadores[k.id]![p]!.estado;
    const b = R.indicadores[k.id]![t]!;
    if (a !== b.estado && a !== 'nd') {
      L.push({
        clase: b.estado,
        texto: `${k.id} pasó de ${ETIQUETA_ESTADO[a].toLowerCase()} a ${ETIQUETA_ESTADO[b.estado].toLowerCase()}: ${formatoIndicador(k, b.valor)}.`,
        etiqueta: ETIQUETA_ESTADO[b.estado],
      });
    }
  }
  for (const a of D.acciones) {
    const x = R.acciones[a.id]![p]!;
    const y = R.acciones[a.id]![t]!;
    if (x < 1 - EPS && y >= 1 - EPS) L.push({ clase: 'ok', texto: `Se completó ${a.id}: ${a.nombre}.`, etiqueta: 'Completada' });
    else if (x <= EPS && y > EPS) L.push({ clase: 'acc', texto: `Arrancó ${a.id}: ${a.nombre}.`, etiqueta: 'Inicio' });
  }
  const m0 = R.madurez[p]!;
  const m1 = R.madurez[t]!;
  if (nombreNivel(m0.general, referencia) !== nombreNivel(m1.general, referencia)) {
    L.push({
      clase: m1.general >= m0.general ? 'ok' : 'crit',
      texto: `La madurez pasó de “${nombreNivel(m0.general, referencia)}” a “${nombreNivel(m1.general, referencia)}”.`,
      etiqueta: 'Madurez',
    });
  }
  const b0 = R.bsc[p]!;
  const b1 = R.bsc[t]!;
  if (b0.nivel !== b1.nivel) {
    L.push({
      clase: b1.total >= b0.total ? 'ok' : 'crit',
      texto: `El diagnóstico BSC pasó de ${b0.nivel.toLowerCase()} a ${b1.nivel.toLowerCase()}.`,
      etiqueta: 'Diagnóstico',
    });
  }
  return L;
}

/** Próximos hitos después del corte: inicios y cierres de acciones, evaluaciones semestrales y metas que vencen. */
export function hitos(tablero: Tablero, R: Resultado, mes: number, ciclo = 1): Hito[] {
  const D = tablero;
  const t = mes;
  const n = Math.min(R.horizonte, t + Math.max(ciclo, 3));
  const L: Hito[] = [];
  for (const a of D.acciones) {
    const ser = R.acciones[a.id]!;
    const [s, e] = extensionAccion(ser);
    if (s != null && s >= t && s < n && ser[t]! <= EPS) L.push({ mes: s + 1, texto: `Empieza ${a.id}: ${a.nombre}`, responsable: a.responsable });
    if (e != null && e > t && e <= n) L.push({ mes: e, texto: `Debe terminar ${a.id}: ${a.nombre}`, responsable: a.responsable });
  }
  for (let m = t + 1; m <= n; m++) {
    if (m % 6 === 0) L.push({ mes: m, texto: 'Repetir el diagnóstico BSC (cada seis meses)', responsable: 'Gerencia' });
    const v = D.indicadores.filter((k) => k.plazoMeses === m && !k.calculo && k.meta != null);
    if (v.length) L.push({ mes: m, texto: `Vence la meta de ${v.map((k) => k.id).join(', ')}`, responsable: '' });
  }
  return L.sort((a, b) => a.mes - b.mes).slice(0, 8);
}
