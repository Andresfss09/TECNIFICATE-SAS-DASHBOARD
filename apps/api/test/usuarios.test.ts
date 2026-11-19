/** Administración de usuarios por el CIO. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { CLAVE_PRUEBA, cliente, entorno, type Entorno } from './ayuda.js';

let E: Entorno;
before(async () => {
  E = await entorno();
});
after(() => E.cerrar());

const U = '/api/v1/usuarios';
const entrar = (correo: string, clave: string) => E.app.inject({ method: 'POST', url: '/api/v1/auth/sesion', payload: { correo, clave } });

describe('Crear usuarios', () => {
  it('con contraseña generada, que aparece una sola vez', async () => {
    const r = await E.pedir('POST', U, { correo: 'Marta.Lopez@Tecnificate.co', nombre: '  Marta López ', rol: 'gerente' });
    assert.equal(r.estado, 201);
    assert.equal(r.cabeceras.location, `${U}/${r.cuerpo.usuario.id}`);
    assert.equal(r.cuerpo.usuario.correo, 'marta.lopez@tecnificate.co', 'el correo se guarda en minúsculas');
    assert.equal(r.cuerpo.usuario.nombre, 'Marta López');
    assert.equal(r.cuerpo.usuario.debeCambiarClave, true);
    assert.equal(typeof r.cuerpo.claveTemporal, 'string');
    const leido = await E.pedir('GET', `${U}/${r.cuerpo.usuario.id}`);
    assert.equal(leido.cuerpo.claveTemporal, undefined);
    assert.equal(JSON.stringify(leido.cuerpo).includes(r.cuerpo.claveTemporal), false);
  });

  it('con una contraseña elegida por el CIO, que también es temporal', async () => {
    const r = await E.pedir('POST', U, { correo: 'pedro@tecnificate.co', nombre: 'Pedro', rol: 'analista', clave: 'Bienvenido-2026' });
    assert.equal(r.estado, 201);
    assert.equal(r.cuerpo.claveTemporal, null);
    assert.equal(r.cuerpo.usuario.debeCambiarClave, true);
  });

  it('aplica la política de contraseñas con mensajes claros', async () => {
    const r = await E.pedir('POST', U, { correo: 'debil@tecnificate.co', nombre: 'Débil', rol: 'analista', clave: 'password123' });
    assert.equal(r.estado, 400);
    assert.deepEqual(r.cuerpo.error.detalles, [{ campo: 'claveTemporal', mensaje: 'Es una contraseña demasiado común.' }]);
    const corta = await E.pedir('POST', U, { correo: 'debil@tecnificate.co', nombre: 'Débil', rol: 'analista', clave: 'abc' });
    assert.deepEqual(
      corta.cuerpo.error.detalles.map((d: { mensaje: string }) => d.mensaje),
      ['Debe tener al menos 10 caracteres.', 'Debe combinar letras y números.'],
    );
  });

  it('rechaza correos repetidos (sin importar mayúsculas), mal formados y roles que no existen', async () => {
    const repetido = await E.pedir('POST', U, { correo: 'MARTA.LOPEZ@tecnificate.co', nombre: 'Otra Marta', rol: 'analista' });
    assert.equal(repetido.estado, 409);
    assert.equal(repetido.cuerpo.error.mensaje, 'Ya hay un usuario con ese correo.');
    assert.equal((await E.pedir('POST', U, { correo: 'sin-arroba', nombre: 'X', rol: 'analista' })).estado, 400);
    const rol = await E.pedir('POST', U, { correo: 'x@tecnificate.co', nombre: 'X', rol: 'administrador' });
    assert.equal(rol.estado, 400);
    assert.equal(rol.cuerpo.error.detalles[0].campo, 'rol');
    assert.equal((await E.pedir('POST', U, { correo: 'x@tecnificate.co', nombre: 'X', rol: 'analista', activo: false })).estado, 400, 'campo no reconocido');
  });

  it('la lista va ordenada por rol: CIO, gerentes y analistas', async () => {
    const r = await E.pedir('GET', U);
    const roles = r.cuerpo.map((u: { rol: string }) => u.rol);
    assert.deepEqual(roles, [...roles].sort((a: string, b: string) => ['cio', 'gerente', 'analista'].indexOf(a) - ['cio', 'gerente', 'analista'].indexOf(b)));
    assert.ok(r.cuerpo.every((u: Record<string, unknown>) => !('claveHash' in u) && !('clave_hash' in u)));
  });
});

describe('Editar usuarios', () => {
  it('cambia nombre y rol; un dato que no cambia no se anota', async () => {
    const u = (await E.pedir('POST', U, { correo: 'editar@tecnificate.co', nombre: 'Editar', rol: 'analista' })).cuerpo.usuario;
    const r = await E.pedir('PATCH', `${U}/${u.id}`, { nombre: 'Editada', rol: 'gerente', activo: true });
    assert.equal(r.estado, 200);
    assert.deepEqual([r.cuerpo.nombre, r.cuerpo.rol, r.cuerpo.rolNombre], ['Editada', 'gerente', 'Gerente']);
    const h = await E.pedir('GET', '/api/v1/historial?tipo=seguridad&limite=1');
    assert.equal(h.cuerpo.entradas[0].resumen, 'Usuario Editada (editar@tecnificate.co): nombre «Editar» → «Editada»; rol Analista → Gerente');
    assert.deepEqual(h.cuerpo.entradas[0].cambios.map((c: { campo: string }) => c.campo), ['nombre', 'rol']);
  });

  it('nunca deja el sistema sin un CIO activo', async () => {
    const yo = E.usuarios.cio.id;
    const quitar = await E.pedir('PATCH', `${U}/${yo}`, { rol: 'gerente' });
    assert.equal(quitar.estado, 409);
    assert.match(quitar.cuerpo.error.mensaje, /único CIO activo/);
    assert.equal((await E.pedir('PATCH', `${U}/${yo}`, { activo: false })).estado, 409);
    /* Con un segundo CIO, ya se puede */
    const otro = (await E.pedir('POST', U, { correo: 'cio2@tecnificate.co', nombre: 'Segundo CIO', rol: 'cio' })).cuerpo.usuario;
    assert.equal((await E.pedir('PATCH', `${U}/${otro.id}`, { activo: false })).estado, 200);
    assert.equal((await E.pedir('PATCH', `${U}/${yo}`, { rol: 'gerente' })).estado, 409, 'el segundo está inactivo: no cuenta');
  });

  it('desactivar cierra las sesiones y bloquea la entrada; reactivar la permite de nuevo', async () => {
    const id = E.usuarios.analista.id;
    const pedir = E.pedirComo('analista');
    assert.equal((await E.pedir('PATCH', `${U}/${id}`, { activo: false })).estado, 200);
    assert.equal((await pedir('GET', '/api/v1/tableros')).estado, 401);
    assert.equal((await entrar('analista@pruebas.test', CLAVE_PRUEBA)).statusCode, 401, 'mismo mensaje que una contraseña equivocada');
    assert.equal((await E.pedir('PATCH', `${U}/${id}`, { activo: true })).estado, 200);
    const login = await entrar('analista@pruebas.test', CLAVE_PRUEBA);
    assert.equal(login.statusCode, 200);
    E.usuarios.analista.token = login.json().token;
  });

  it('un usuario no se puede borrar: solo desactivar', async () => {
    const r = await E.pedir('DELETE', `${U}/${E.usuarios.gerente.id}`);
    assert.equal(r.estado, 404);
  });
});

describe('Restablecer la contraseña', () => {
  it('pone una temporal, desbloquea la cuenta y cierra todas las sesiones', async () => {
    const u = (await E.pedir('POST', U, { correo: 'olvido@tecnificate.co', nombre: 'Olvido', rol: 'analista', clave: 'Primera-2026-q' })).cuerpo.usuario;
    const sesion = cliente(E.app, (await entrar('olvido@tecnificate.co', 'Primera-2026-q')).json().token);
    for (let i = 0; i < 5; i++) await entrar('olvido@tecnificate.co', `Mal-${i}-clave-x`);
    assert.equal((await entrar('olvido@tecnificate.co', 'Primera-2026-q')).statusCode, 429);

    const r = await E.pedir('POST', `${U}/${u.id}/clave`);
    assert.equal(r.estado, 200);
    assert.equal(r.cuerpo.usuario.bloqueadoHasta, null);
    assert.equal(r.cuerpo.usuario.debeCambiarClave, true);
    assert.equal((await sesion('GET', '/api/v1/auth/yo')).estado, 401, 'sus sesiones se cerraron');
    assert.equal((await entrar('olvido@tecnificate.co', r.cuerpo.claveTemporal)).statusCode, 200);
    const h = await E.pedir('GET', '/api/v1/historial?tipo=seguridad&limite=1');
    assert.match(h.cuerpo.entradas[0].resumen, /^Inició sesión$/);
    const todo = await E.pedir('GET', '/api/v1/historial?tipo=seguridad&limite=20');
    const ops = todo.cuerpo.entradas.map((e: { operacion: string }) => e.operacion);
    assert.ok(ops.includes('restablecer-clave'));
    assert.ok(todo.cuerpo.entradas.some((e: { resumen: string }) => /Cuenta bloqueada 15 minutos/.test(e.resumen)));
  });
});
