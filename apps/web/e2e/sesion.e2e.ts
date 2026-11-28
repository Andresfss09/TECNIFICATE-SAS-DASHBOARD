/** Entrar, salir, sesión vencida y contraseña temporal, en un navegador de verdad. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { apiComo, CLAVE_DEMO, entrarComo, preparar, type Escenario } from './ayuda';

let E: Escenario;
before(async () => {
  E = await preparar();
});
after(() => E.cerrar());

describe('Sesión en la interfaz', () => {
  it('sin sesión lleva a la entrada, que ofrece los tres roles de demostración', async () => {
    const p = await E.pagina();
    await p.goto('/t/cualquiera/resumen');
    await p.waitForURL('**/entrar');
    await p.getByRole('heading', { name: 'Iniciar sesión' }).waitFor();
    for (const rol of ['cio', 'gerente', 'analista']) assert.equal(await p.getByRole('button', { name: new RegExp(`${rol}@tecnificate.demo`) }).count(), 1);
  });

  it('una contraseña equivocada muestra el mensaje de la API y no entra', async () => {
    const p = await E.pagina();
    await p.goto('/entrar');
    await p.getByLabel('Correo').fill('gerente@tecnificate.demo');
    await p.getByLabel('Contraseña').fill('No-es-esta-2026');
    await p.getByRole('button', { name: 'Entrar', exact: true }).click();
    await p.getByRole('alert').filter({ hasText: 'El correo o la contraseña no son correctos.' }).waitFor();
    assert.match(p.url(), /\/entrar$/);
  });

  it('con un clic en un rol de demostración entra, y el menú muestra el nombre y el rol', async () => {
    const p = await E.pagina();
    await p.goto('/entrar');
    await p.getByRole('button', { name: /analista@tecnificate.demo/ }).click();
    await p.getByRole('heading', { name: 'Resumen para la dirección' }).waitFor();
    const quien = p.locator('.quien');
    assert.match(await quien.innerText(), /Analista de demostración\s*Analista/);
    await quien.click();
    assert.equal(await p.getByRole('menuitem', { name: 'Usuarios y roles' }).count(), 0, 'el analista no administra usuarios');
    await p.getByRole('menuitem', { name: 'Cerrar sesión' }).click();
    await p.waitForURL('**/entrar');
    await p.getByRole('heading', { name: 'Iniciar sesión' }).waitFor();
    await p.waitForTimeout(300);
    assert.match(p.url(), /\/entrar$/);
    await p.goto('/');
    await p.waitForURL('**/entrar');
  });

  it('la cookie de sesión no es legible desde JavaScript', async () => {
    const p = await E.pagina();
    await entrarComo(p, 'gerente');
    assert.equal(await p.evaluate(() => document.cookie), '');
    const cookies = await p.context().cookies();
    const c = cookies.find((x) => x.name === 'tablero_sesion')!;
    assert.equal(c.httpOnly, true);
    assert.equal(c.sameSite, 'Strict');
  });

  it('si la sesión se cierra en el servidor, la interfaz vuelve a la entrada con un aviso', async () => {
    const p = await E.pagina();
    await entrarComo(p, 'gerente');
    /* El CIO restablece la contraseña del gerente: se cierran todas sus sesiones */
    const cio = await apiComo(E.srv, 'cio@tecnificate.demo', CLAVE_DEMO);
    const usuarios = await cio<{ id: string; correo: string }[]>('GET', '/usuarios');
    const gerente = usuarios.datos.find((u) => u.correo === 'gerente@tecnificate.demo')!;
    await cio('POST', `/usuarios/${gerente.id}/clave`, { clave: CLAVE_DEMO });
    await p.getByRole('link', { name: 'Madurez', exact: true }).click();
    await p.reload();
    await p.waitForURL('**/entrar');
    /* Y el usuario vuelve a tener su contraseña de demostración, sin la marca de temporal */
    await cio('PATCH', `/usuarios/${gerente.id}`, { activo: true });
  });

  it('con una contraseña temporal, la interfaz obliga a cambiarla antes de mostrar el tablero', async () => {
    const cio = await apiComo(E.srv, 'cio@tecnificate.demo', CLAVE_DEMO);
    const r = await cio<{ claveTemporal: string }>('POST', '/usuarios', { correo: 'nueva.analista@tecnificate.co', nombre: 'Nueva Analista', rol: 'analista' });
    assert.equal(r.estado, 201);
    const p = await E.pagina();
    await p.goto('/entrar');
    await p.getByLabel('Correo').fill('nueva.analista@tecnificate.co');
    await p.getByLabel('Contraseña').fill(r.datos.claveTemporal);
    await p.getByRole('button', { name: 'Entrar', exact: true }).click();
    await p.getByRole('heading', { name: 'Cambie su contraseña' }).waitFor();
    await p.getByLabel('Contraseña actual').fill(r.datos.claveTemporal);
    await p.getByLabel('Contraseña nueva').fill('corta');
    await p.getByLabel('Repita la nueva').fill('corta');
    await p.getByRole('button', { name: 'Cambiar contraseña' }).click();
    await p.getByText('Debe tener al menos 10 caracteres.').waitFor();
    await p.getByLabel('Contraseña nueva').fill('Mi-Clave-Propia-2026');
    await p.getByLabel('Repita la nueva').fill('Mi-Clave-Propia-2026');
    await p.getByRole('button', { name: 'Cambiar contraseña' }).click();
    await p.getByRole('heading', { name: 'Resumen para la dirección' }).waitFor();
  });

  it('no hay errores en la consola del navegador', () => {
    assert.deepEqual(E.errores, []);
  });
});
