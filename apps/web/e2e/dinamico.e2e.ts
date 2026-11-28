/**
 * Lo dinámico: el corte, el escenario y el simulador recalculan al instante en el
 * navegador; los cambios de otra persona llegan solos; dos ediciones a la vez no se
 * pisan; y la interfaz se puede usar en un teléfono y en tema oscuro.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Page } from 'playwright';
import { abrir, aviso, entrarComo, preparar, type Escenario } from './ayuda';

let E: Escenario;
before(async () => {
  E = await preparar();
});
after(() => E.cerrar());

const madurez = async (p: Page) => (await p.locator('.tile').filter({ hasText: 'Madurez digital' }).locator('.val').innerText()).replace(/\s+/g, ' ');

/** Espera a que la madurez del resumen deje de ser `antes`: la dirección cambia un instante antes que la pantalla. */
const madurezDistinta = async (p: Page, antes: string) => {
  await p.waitForFunction(
    (a) => {
      const tile = [...document.querySelectorAll<HTMLElement>('.tile')].find((t) => t.innerText.includes('Madurez digital'));
      const val = tile?.querySelector<HTMLElement>('.val')?.innerText.replace(/\s+/g, ' ');
      return val != null && val !== a;
    },
    antes,
    { timeout: 5000 },
  );
  return madurez(p);
};

describe('El corte y los escenarios', () => {
  it('mover el mes recalcula todo sin pedir datos al servidor, y el corte queda en la dirección', async () => {
    const p = await E.pagina();
    await entrarComo(p, 'analista');
    const peticiones: string[] = [];
    p.on('request', (r) => r.url().includes('/api/') && peticiones.push(r.url()));
    const inicial = await madurez(p);
    await p.getByRole('slider', { name: 'Mes de corte del plan' }).fill('18');
    await p.getByText('Mes 18', { exact: true }).waitFor();
    const al18 = await madurez(p);
    assert.notEqual(al18, inicial, 'la madurez cambia con el corte');
    assert.match(p.url(), /[?&]mes=18/);
    /* Solo puede aparecer la consulta periódica del tablero (cada 15 s), nunca un cálculo */
    const otras = peticiones.filter((u) => !/\/api\/v1\/tableros\/[0-9a-f-]{36}$/.test(new URL(u).pathname));
    assert.deepEqual(otras, [], 'mover el corte no le pide cálculos a la API');
    await p.reload();
    await p.getByText('Mes 18', { exact: true }).waitFor();
    assert.equal(await madurez(p), al18, 'al recargar se conserva el corte');
  });

  it('el escenario pesimista da otros números que el plan, y el ciclo cambia los períodos', async () => {
    const p = await E.pagina();
    await entrarComo(p, 'analista');
    await p.getByRole('slider', { name: 'Mes de corte del plan' }).fill('12');
    await p.getByText('Mes 12', { exact: true }).waitFor();
    const plan = await madurez(p);
    await p.getByRole('group', { name: 'Escenario' }).getByRole('button', { name: 'Pesimista' }).click();
    await p.waitForURL(/esc=pes/);
    assert.notEqual(await madurezDistinta(p, plan), plan);
    await p.getByRole('group', { name: 'Ciclo de seguimiento' }).getByRole('button', { name: /Trimestral/ }).click();
    await p.waitForURL(/ciclo=3/);
    await p.getByRole('heading', { name: 'Qué cambió frente al trimestre anterior' }).waitFor();
    await p.getByRole('button', { name: 'Período siguiente' }).click();
    await p.getByText('Mes 15', { exact: true }).waitFor();
  });

  it('el simulador muestra la diferencia frente al plan mientras se mueve', async () => {
    const p = await E.pagina();
    await entrarComo(p, 'analista');
    await p.getByRole('slider', { name: 'Mes de corte del plan' }).fill('12');
    await p.getByRole('button', { name: 'Simular' }).click();
    const fila = p.locator('.simp-row').filter({ hasText: 'frente al plan' });
    assert.doesNotMatch(await fila.innerText(), /−/, 'con el plan no hay diferencia');
    await p.getByRole('slider', { name: 'Retraso de inicio' }).fill('6');
    await fila.getByText(/−/).first().waitFor();
    await p.getByRole('button', { name: /Simulando: Personalizado/ }).waitFor();
    await p.getByText('Puede simular libremente. Guardar escenarios es tarea del gerente o del CIO.').waitFor();
    await p.getByRole('button', { name: 'Volver al escenario elegido' }).click();
    assert.doesNotMatch(await fila.innerText(), /−/);
  });

  it('un clic en el gráfico de trayectoria mueve el corte a ese mes', async () => {
    const p = await E.pagina();
    await entrarComo(p, 'analista');
    const g = p.getByRole('img', { name: /Trayectoria de los índices/ });
    await g.scrollIntoViewIfNeeded();
    const caja = (await g.boundingBox())!;
    await p.mouse.click(caja.x + caja.width * 0.45, caja.y + caja.height / 2);
    await p.waitForFunction(() => document.querySelector('.rail-now .num')?.textContent !== 'Mes 0');
    const mes = Number((await p.locator('.rail-now .num').innerText()).replace(/\D/g, ''));
    assert.ok(mes > 5 && mes < 25, `mes ${mes}`);
  });
});

describe('Varias personas a la vez', () => {
  it('si otra persona guardó primero, la segunda recibe un aviso claro y los datos nuevos', async () => {
    const a = await E.pagina();
    const b = await E.pagina();
    const c = await E.pagina();
    for (const p of [a, b]) {
      await entrarComo(p, 'gerente');
      await abrir(p, 'Scorecard BSC', 'Scorecard BSC');
      await p.getByRole('button', { name: /^P2 / }).click();
    }
    await entrarComo(c, 'cio');
    /* B abre el formulario antes de que A guarde */
    await b.locator('#detalle').getByRole('button', { name: 'Ajustar meta' }).click();
    await b.getByRole('dialog').getByLabel('Meta', { exact: true }).fill('92');
    await a.locator('#detalle').getByRole('button', { name: 'Ajustar meta' }).click();
    await a.getByRole('dialog').getByLabel('Meta', { exact: true }).fill('95');
    await a.getByRole('dialog').getByRole('button', { name: 'Guardar cambios' }).click();
    await aviso(a, /P2 actualizado/);
    await b.getByRole('dialog').getByRole('button', { name: 'Guardar cambios' }).click();
    await aviso(b, /Otra persona cambió el tablero mientras usted editaba/);
    await b.locator('#detalle .kpih').getByText('95 %').waitFor();
    /* C no hizo nada: el tablero se vuelve a consultar solo y avisa del cambio */
    await c.locator('.aviso').filter({ hasText: /Otra persona actualizó el tablero/ }).waitFor({ timeout: 25_000 });
  });
});

describe('Teléfono, tema oscuro y accesibilidad básica', () => {
  it('en un teléfono ninguna vista se sale del ancho de la pantalla', async () => {
    const p = await E.pagina({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    await entrarComo(p, 'cio');
    for (const [pestana, titulo] of [
      ['Resumen', 'Resumen para la dirección'],
      ['Scorecard BSC', 'Scorecard BSC'],
      ['Madurez', 'Madurez digital'],
      ['Portafolio', 'Portafolio del PETI'],
      ['Riesgos y brechas', 'Riesgos y brechas'],
      ['Evaluador IA', 'Evaluador de Gobernanza de IA (OCDE · USC)'],
      ['Equidad y normas', 'Equidad territorial y cumplimiento normativo'],
      ['Sistemas y deriva', 'Sistemas de IA, explicabilidad y deriva en vivo'],
      ['Datos y decisiones', 'Decisiones ejecutivas y gobierno de datos (PII)'],
      ['Arquitectura', 'Arquitectura de referencia unificada (TI · Datos · IA)'],
      ['Contexto', 'Contexto de TECNIFICATE'],
      ['Datos', 'Datos y método'],
      ['Historial', 'Historial de cambios'],
    ]) {
      await abrir(p, pestana!, titulo!);
      const desborde = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(desborde <= 0, `${pestana} se sale ${desborde} px`);
    }
  });

  it('el tema oscuro se aplica y se recuerda', async () => {
    const p = await E.pagina({ colorScheme: 'light' });
    await entrarComo(p, 'gerente');
    await p.getByRole('button', { name: /Cambiar a tema oscuro/ }).click();
    assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), 'dark');
    const fondo = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
    assert.equal(fondo, 'rgb(12, 19, 34)');
    await p.reload();
    await p.getByRole('heading', { name: 'Resumen para la dirección' }).waitFor();
    assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), 'dark');
  });

  it('con el teclado se llega a las pestañas y el foco se ve', async () => {
    const p = await E.pagina();
    await entrarComo(p, 'analista');
    await p.keyboard.press('Tab');
    await p.keyboard.press('Tab');
    const enfocado = await p.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      return { etiqueta: el.tagName, contorno: getComputedStyle(el).outlineStyle };
    });
    assert.equal(enfocado.contorno, 'solid');
  });

  it('no hay errores en la consola ni violaciones de la política de contenido', () => {
    assert.deepEqual(E.errores, []);
  });
});
