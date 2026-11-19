/**
 * Cada rol ve los controles de lo que puede hacer, guarda, y el cambio queda en el
 * historial con su nombre. La interfaz solo oculta: la API es la que decide.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { abrir, apiComo, aviso, CLAVE_DEMO, entrarComo, preparar, type Escenario } from './ayuda';

let E: Escenario;
before(async () => {
  E = await preparar();
});
after(() => E.cerrar());

describe('Analista: monitorea', () => {
  it('registra una medición; el indicador y el historial la muestran con su nombre', async () => {
    const p = await E.pagina();
    await entrarComo(p, 'analista');
    await abrir(p, 'Scorecard BSC', 'Scorecard BSC');
    const detalle = p.locator('#detalle');
    assert.equal(await detalle.getByRole('button', { name: 'Ajustar meta' }).count(), 0, 'ajustar metas es del gerente');
    await detalle.getByRole('button', { name: 'Registrar medición' }).click();
    const dlg = p.getByRole('dialog');
    await dlg.getByLabel('Mes del plan').fill('1');
    await dlg.getByLabel(/^Valor/).fill('71');
    await dlg.getByLabel('Nota').fill('Registro de horas de diciembre');
    await dlg.getByRole('button', { name: 'Registrar medición' }).click();
    await aviso(p, /Medición de F1 registrada · revisión 2/);
    await detalle.getByText('Registro de horas de diciembre').waitFor();
    /* Al mes 1, el valor de F1 es la medición real */
    await p.goto(`${new URL(p.url()).pathname}?mes=1&k=F1`);
    await p.locator('#detalle').getByText('medido', { exact: true }).waitFor();
    assert.match(await p.locator('#detalle .kpih').first().innerText(), /71 %/);
    await abrir(p, 'Historial', 'Historial de cambios');
    const primera = p.locator('.hist article').first();
    assert.match(await primera.innerText(), /Nuevo: Medición de F1, mes 1[\s\S]*Analista[\s\S]*Analista de demostración/);
    await primera.getByRole('button', { name: /Ver detalle/ }).click();
    assert.match(await primera.locator('table').innerText(), /\(creado\)|nuevo/);
  });

  it('en una acción solo puede reportar el avance real', async () => {
    const p = await E.pagina();
    await entrarComo(p, 'analista');
    await abrir(p, 'Portafolio', 'Portafolio del PETI');
    await p.getByRole('button', { name: /I-02/ }).click();
    const dlg = p.getByRole('dialog');
    assert.equal(await dlg.getByLabel('Fin (mes)').isDisabled(), true);
    await dlg.getByText('Su rol registra el avance real').waitFor();
    await dlg.getByLabel('Avance real (%)').fill('35');
    await dlg.getByRole('button', { name: 'Guardar avance' }).click();
    await aviso(p, /I-02 actualizada/);
  });

  it('ve los pesos de las perspectivas pero no puede moverlos, y no ve la gestión de usuarios', async () => {
    const p = await E.pagina();
    await entrarComo(p, 'analista');
    await abrir(p, 'Scorecard BSC', 'Scorecard BSC');
    assert.equal(await p.getByRole('slider', { name: /Peso de/ }).count(), 0);
    await p.getByText('Los fija el CIO.').waitFor();
    await p.goto('/usuarios');
    await p.getByText('Solo el CIO administra los usuarios y sus roles.').waitFor();
  });

  it('aunque alguien muestre un botón a la fuerza, la API rechaza lo que el rol no puede hacer', async () => {
    const analista = await apiComo(E.srv, 'analista@tecnificate.demo', CLAVE_DEMO);
    const tableros = await analista<{ id: string }[]>('GET', '/tableros');
    const r = await analista('PATCH', `/tableros/${tableros.datos[0]!.id}/pesos`, { F: 40 });
    assert.equal(r.estado, 403);
  });
});

describe('Gerente: gestiona', () => {
  it('ajusta la meta de un indicador', async () => {
    const p = await E.pagina();
    await entrarComo(p, 'gerente');
    await abrir(p, 'Scorecard BSC', 'Scorecard BSC');
    await p.getByRole('button', { name: /^C1 / }).click();
    await p.locator('#detalle').getByRole('button', { name: 'Ajustar meta' }).click();
    const dlg = p.getByRole('dialog');
    await dlg.getByLabel('Meta', { exact: true }).fill('8');
    await dlg.getByRole('button', { name: 'Guardar cambios' }).click();
    await aviso(p, /C1 actualizado/);
    assert.match(await p.locator('#detalle .kpih').first().innerText(), /8,0 %/);
  });

  it('en un criterio de madurez vincula acciones, pero la meta es del CIO', async () => {
    const p = await E.pagina();
    await entrarComo(p, 'gerente');
    await abrir(p, 'Madurez', 'Madurez digital');
    await p.getByRole('button', { name: 'Editar criterio' }).click();
    const dlg = p.getByRole('dialog');
    assert.equal(await dlg.getByLabel('Riesgo', { exact: true }).isDisabled(), true);
    await dlg.getByText(/Su rol puede ver pero no cambiar: meta, riesgo, principio/).waitFor();
    await dlg.getByLabel(/I-01 · /).check();
    await dlg.getByRole('button', { name: 'Guardar cambios' }).click();
    await aviso(p, /C04 actualizado/);
  });

  it('guarda un escenario simulado y queda disponible para todos', async () => {
    const p = await E.pagina();
    await entrarComo(p, 'gerente');
    await p.getByRole('button', { name: 'Simular' }).click();
    await p.getByRole('slider', { name: 'Ritmo de ejecución' }).fill('70');
    await p.getByRole('button', { name: 'Guardar como escenario' }).click();
    await p.getByRole('dialog').getByLabel('Nombre').fill('Ritmo lento');
    await p.getByRole('dialog').getByRole('button', { name: 'Guardar escenario' }).click();
    await aviso(p, /Se guardó el escenario «Ritmo lento»/);
    assert.match(p.url(), /esc=[0-9a-f-]{36}/);
    const otra = await E.pagina();
    await entrarComo(otra, 'analista');
    assert.ok((await otra.getByLabel('Escenario guardado').innerText()).includes('Ritmo lento'));
  });
});

describe('CIO: gobierna', () => {
  it('cambia los pesos de las perspectivas', async () => {
    const p = await E.pagina();
    await entrarComo(p, 'cio');
    await abrir(p, 'Scorecard BSC', 'Scorecard BSC');
    await p.getByRole('slider', { name: 'Peso de Finanzas' }).fill('40');
    await p.getByRole('button', { name: 'Guardar pesos' }).click();
    await aviso(p, /Pesos guardados/);
  });

  it('crea un usuario y ve su contraseña temporal una sola vez', async () => {
    const p = await E.pagina();
    await entrarComo(p, 'cio');
    await p.locator('.quien').click();
    await p.getByRole('menuitem', { name: 'Usuarios y roles' }).click();
    await p.getByRole('button', { name: 'Agregar usuario' }).click();
    const dlg = p.getByRole('dialog');
    await dlg.getByLabel('Nombre').fill('Ana Gestión');
    await dlg.getByLabel('Correo').fill('ana.gestion@tecnificate.co');
    await dlg.getByLabel(/^Gerente/).check();
    await dlg.getByRole('button', { name: 'Agregar usuario' }).click();
    const clave = await p.locator('[data-clave]').innerText();
    assert.match(clave, /^[A-Za-z2-9]{4}(-[A-Za-z2-9]{4}){3}$/);
    await p.getByRole('button', { name: 'Listo' }).click();
    await p.getByRole('cell', { name: /Ana Gestión/ }).waitFor();
  });

  it('no puede quitarse el rol si es el único CIO: la API lo impide y la interfaz lo explica', async () => {
    const p = await E.pagina();
    await entrarComo(p, 'cio');
    await p.goto('/usuarios');
    await p.getByLabel('Rol de CIO de demostración').selectOption('gerente');
    await aviso(p, /único CIO activo/);
    assert.equal(await p.getByLabel('Rol de CIO de demostración').inputValue(), 'cio');
  });

  it('ve los eventos de seguridad en el historial de la aplicación', async () => {
    const p = await E.pagina();
    await entrarComo(p, 'cio');
    await p.goto('/historial');
    await p.getByRole('button', { name: 'Seguridad' }).click();
    await p.getByText('Inició sesión').first().waitFor();
    assert.ok((await p.locator('.hist article').count()) > 3);
  });

  it('no hay errores en la consola del navegador', () => {
    assert.deepEqual(E.errores, []);
  });
});
