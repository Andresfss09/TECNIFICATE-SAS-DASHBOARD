/**
 * Demostración del motor en la terminal: compara los tres escenarios en varios cortes
 * y lista las alertas de uno de ellos.
 *
 *   npm run demo            (plan, pesimista y optimista)
 *   npm run demo -- 18 pes  (alertas del mes 18 en el escenario pesimista)
 */
import {
  alertas, calcular, CASO_BASE, conteo, fecha, nf, nombreNivel, nuevoEscenario, type Tablero,
} from '../packages/engine/src/index.js';

const mesAlertas = Number(process.argv[2] ?? 12);
const escAlertas = process.argv[3] ?? 'plan';
const tablero: Tablero = { ...CASO_BASE, meta: { ...CASO_BASE.meta, mesActual: 0 } };
const col = (s: string | number, n: number) => String(s).padStart(n);

console.log('\nTECNIFICATE S.A.S. · motor del tablero de gobierno de TI\n');
for (const id of ['plan', 'pes', 'opt'] as const) {
  const esc = nuevoEscenario(id);
  const R = calcular(tablero, esc);
  console.log(`Escenario ${esc.nombre}: ritmo ${esc.ritmo} %, retraso ${esc.retraso} meses, efectividad ${esc.efectividad} %, sobrecosto ${esc.sobrecosto} %`);
  console.log('  Mes  Fecha      Madurez  Nivel            BSC   Normal  Mod.  Crít.  Sin medir  Plan   Ejecutado   B/C');
  for (const t of [0, 3, 6, 12, 18, 24, 36]) {
    const c = conteo(tablero, R, t);
    const m = R.madurez[t]!;
    const p = R.presupuesto[t]!;
    console.log(
      `  ${col(t, 3)}  ${fecha(tablero.meta.inicio, t).padEnd(9)}  ${col(nf(m.general, 2), 7)}  ${nombreNivel(m.general).padEnd(15)}  ${col(R.bsc[t]!.total, 3)}  ${col(c.ok, 7)}  ${col(c.mod, 4)}  ${col(c.crit, 5)}  ${col(c.nd + c.sm, 9)}  ${col(nf(R.avancePlan[t]!), 3)} %  ${col('US$ ' + nf(p.ejecutado), 10)}  ${col(nf(p.bc, 2), 4)}`,
    );
  }
  console.log();
}
const esc = nuevoEscenario(escAlertas);
const R = calcular(tablero, esc);
console.log(`Alertas del mes ${mesAlertas} (${fecha(tablero.meta.inicio, mesAlertas, true)}), escenario ${esc.nombre}:`);
for (const a of alertas(tablero, R, mesAlertas)) console.log(`  [${a.severidad.padEnd(4)}] ${a.titulo}\n         ${a.detalle}`);
console.log();
