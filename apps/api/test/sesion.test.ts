/** Inicio y cierre de sesión, vencimientos, bloqueos y contraseñas. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, before, beforeEach, describe, it } from 'node:test';
import { HORAS_INACTIVIDAD, HORAS_MAXIMAS, MAX_INTENTOS, MINUTOS_BLOQUEO } from '../src/repos/usuarios.js';
import { CLAVE_PRUEBA, cliente, entorno, type Entorno } from './ayuda.js';

let E: Entorno;
before(async () => {
  E = await entorno();
});
after(() => E.cerrar());
beforeEach(() => E.reiniciarReloj());

const HORA = 3_600_000;
const entrar = (correo: string, clave: string, ip = '10.0.0.1') =>
  E.app.inject({ method: 'POST', url: '/api/v1/auth/sesion', payload: { correo, clave }, remoteAddress: ip });

describe('Iniciar sesión', () => {
  it('devuelve el token, el rol, los permisos y una cookie httpOnly y SameSite=Strict', async () => {
    const r = await entrar('gerente@pruebas.test', CLAVE_PRUEBA);
    assert.equal(r.statusCode, 200);
    const c = r.json();
    assert.equal(c.usuario.rol, 'gerente');
    assert.equal(c.usuario.rolNombre, 'Gerente');
    assert.deepEqual(c.permisos, ['tablero:leer', 'seguimiento:registrar', 'historial:leer', 'plan:editar', 'tablero:crear']);
    assert.equal(c.usuario.claveHash, undefined, 'nunca devuelve el hash');
    const cookie = String(r.headers['set-cookie']);
    assert.match(cookie, new RegExp(`^tablero_sesion=${c.token};`));
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Strict/);
    assert.match(cookie, /Path=\/api/);
    /* La sesión dura 8 horas sin uso y 24 como máximo */
    assert.equal(new Date(c.expiraEn).getTime() - E.app.ahora().getTime(), HORAS_INACTIVIDAD * HORA);
    assert.equal(new Date(c.venceEn).getTime() - E.app.ahora().getTime(), HORAS_MAXIMAS * HORA);
  });

  it('el token sirve en Authorization: Bearer y en la cookie', async () => {
    const { token } = (await entrar('analista@pruebas.test', CLAVE_PRUEBA)).json();
    assert.equal((await cliente(E.app, token)('GET', '/api/v1/auth/yo')).cuerpo.usuario.rol, 'analista');
    const porCookie = await E.app.inject({ method: 'GET', url: '/api/v1/auth/yo', cookies: { tablero_sesion: token } });
    assert.equal(porCookie.statusCode, 200);
    assert.equal(porCookie.json().usuario.correo, 'analista@pruebas.test');
  });

  it('el correo no distingue mayúsculas ni espacios alrededor', async () => {
    assert.equal((await entrar('  CIO@Pruebas.Test ', CLAVE_PRUEBA)).statusCode, 200);
  });

  it('correo inexistente y contraseña equivocada responden lo mismo: no revela qué correos existen', async () => {
    const a = await entrar('nadie@pruebas.test', CLAVE_PRUEBA, '10.0.0.2');
    const b = await entrar('gerente@pruebas.test', 'Otra-Clave-2026', '10.0.0.2');
    assert.equal(a.statusCode, 401);
    assert.equal(b.statusCode, 401);
    assert.deepEqual(a.json(), b.json());
    assert.equal(a.json().error.codigo, 'no-autenticado');
  });

  it('la base guarda el SHA-256 del token y un hash scrypt de la contraseña, nunca los originales', async () => {
    const { token } = (await entrar('cio@pruebas.test', CLAVE_PRUEBA)).json();
    const hash = createHash('sha256').update(token).digest('hex');
    const s = await E.db.query<{ token_hash: string }>('select token_hash from sesion where token_hash = $1', [hash]);
    assert.equal(s.rows.length, 1);
    const crudo = await E.db.query("select 1 from sesion where token_hash = $1 union all select 1 from usuario where clave_hash like '%' || $2 || '%'", [token, CLAVE_PRUEBA]);
    assert.equal(crudo.rows.length, 0);
    const u = await E.db.query<{ clave_hash: string }>("select clave_hash from usuario where correo = 'cio@pruebas.test'");
    assert.match(u.rows[0]!.clave_hash, /^scrypt\$32768\$8\$1\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
  });

  it('sin sesión, con un token inventado o mal formado: 401', async () => {
    const sin = await E.sinSesion('GET', '/api/v1/tableros');
    assert.equal(sin.estado, 401);
    assert.match(sin.cuerpo.error.mensaje, /Inicie sesión/);
    const inventado = await cliente(E.app, 'x'.repeat(43))('GET', '/api/v1/tableros');
    assert.equal(inventado.estado, 401);
    assert.match(inventado.cuerpo.error.mensaje, /venció o fue cerrada/);
    assert.equal((await E.sinSesion('GET', '/api/v1/tableros', undefined, { authorization: 'Basic abc' })).estado, 401);
  });

  it('la salud del servicio y la documentación no piden sesión', async () => {
    assert.equal((await E.sinSesion('GET', '/api/v1/salud')).estado, 200);
    assert.equal((await E.app.inject({ method: 'GET', url: '/docs/json' })).statusCode, 200);
  });
});

describe('Vencimiento y cierre', () => {
  it('vence tras 8 horas sin uso', async () => {
    const pedir = cliente(E.app, (await entrar('analista@pruebas.test', CLAVE_PRUEBA)).json().token);
    E.avanzar(HORAS_INACTIVIDAD * HORA - 60_000);
    assert.equal((await pedir('GET', '/api/v1/auth/yo')).estado, 200);
    E.avanzar(HORAS_INACTIVIDAD * HORA + 1);
    assert.equal((await pedir('GET', '/api/v1/auth/yo')).estado, 401);
  });

  it('cada uso corre el vencimiento, pero nunca más allá de 24 horas', async () => {
    const pedir = cliente(E.app, (await entrar('analista@pruebas.test', CLAVE_PRUEBA)).json().token);
    let anterior = 0;
    for (const h of [4, 8, 12, 16, 20, 23]) {
      E.avanzar((h - anterior) * HORA);
      anterior = h;
      assert.equal((await pedir('GET', '/api/v1/auth/yo')).estado, 200, `a las ${h} horas`);
    }
    E.avanzar(2 * HORA); /* 25 horas desde que entró: pasó el máximo aunque la usó cada pocas horas */
    assert.equal((await pedir('GET', '/api/v1/auth/yo')).estado, 401);
  });

  it('cerrar sesión invalida el token en el servidor y borra la cookie', async () => {
    const { token } = (await entrar('gerente@pruebas.test', CLAVE_PRUEBA)).json();
    const pedir = cliente(E.app, token);
    const r = await pedir('DELETE', '/api/v1/auth/sesion');
    assert.equal(r.estado, 204);
    assert.match(String(r.cabeceras['set-cookie']), /tablero_sesion=;.*Expires=Thu, 01 Jan 1970/);
    assert.equal((await pedir('GET', '/api/v1/auth/yo')).estado, 401);
    /* Cerrar sin sesión no falla: solo borra la cookie */
    assert.equal((await E.sinSesion('DELETE', '/api/v1/auth/sesion')).estado, 204);
  });
});

describe('Bloqueos por intentos fallidos', () => {
  it(`tras ${MAX_INTENTOS} contraseñas equivocadas bloquea la cuenta ${MINUTOS_BLOQUEO} minutos, aunque luego llegue la correcta`, async () => {
    const correo = 'bloqueo@pruebas.test';
    const creado = await E.pedir('POST', '/api/v1/usuarios', { correo, nombre: 'Bloqueo', rol: 'analista', clave: 'Temporal-2026-x' });
    assert.equal(creado.estado, 201);
    for (let i = 1; i < MAX_INTENTOS; i++) assert.equal((await entrar(correo, `Equivocada-${i}0`, '10.0.1.1')).statusCode, 401);
    const quinta = await entrar(correo, 'Equivocada-50', '10.0.1.1');
    assert.equal(quinta.statusCode, 429);
    assert.equal(quinta.json().error.codigo, 'demasiados-intentos');
    assert.equal(quinta.headers['retry-after'], String(MINUTOS_BLOQUEO * 60));

    const correcta = await entrar(correo, 'Temporal-2026-x', '10.0.1.1');
    assert.equal(correcta.statusCode, 429, 'bloqueada: ni la contraseña correcta entra');
    assert.match(correcta.json().error.mensaje, /bloqueada.*15 minutos/);

    E.avanzar(MINUTOS_BLOQUEO * 60_000 + 1000);
    assert.equal((await entrar(correo, 'Temporal-2026-x', '10.0.1.1')).statusCode, 200);
  });

  it('un acierto reinicia la cuenta de intentos fallidos', async () => {
    const correo = 'reinicio@pruebas.test';
    await E.pedir('POST', '/api/v1/usuarios', { correo, nombre: 'Reinicio', rol: 'analista', clave: 'Temporal-2026-y' });
    for (let ronda = 0; ronda < 2; ronda++) {
      for (let i = 1; i < MAX_INTENTOS; i++) await entrar(correo, `Mala-clave-${i}0`, '10.0.2.1');
      assert.equal((await entrar(correo, 'Temporal-2026-y', '10.0.2.1')).statusCode, 200, `ronda ${ronda + 1}`);
    }
  });

  it('limita los intentos fallidos por IP aunque cada uno use un correo distinto', async () => {
    const E2 = await entorno(undefined, { limiteIngreso: { maximo: 4, ventanaMs: 10 * 60_000 } });
    try {
      const ip = '10.9.9.9';
      const probar = (correo: string, clave = 'Cualquier-cosa-1', desde = ip) =>
        E2.app.inject({ method: 'POST', url: '/api/v1/auth/sesion', payload: { correo, clave }, remoteAddress: desde });
      for (let i = 0; i < 4; i++) assert.equal((await probar(`persona${i}@pruebas.test`)).statusCode, 401);
      const bloqueado = await probar('otra@pruebas.test');
      assert.equal(bloqueado.statusCode, 429);
      assert.ok(Number(bloqueado.headers['retry-after']) > 0);
      /* Ni la contraseña correcta pasa desde esa IP; desde otra sí */
      assert.equal((await probar('cio@pruebas.test', CLAVE_PRUEBA)).statusCode, 429);
      assert.equal((await probar('cio@pruebas.test', CLAVE_PRUEBA, '10.1.1.1')).statusCode, 200);
      E2.avanzar(10 * 60_000 + 1);
      assert.equal((await probar('cio@pruebas.test', CLAVE_PRUEBA)).statusCode, 200);
    } finally {
      await E2.cerrar();
    }
  });

  it('detrás de un proxy (TRUST_PROXY), cuenta los intentos por la IP real y marca la cookie Secure', async () => {
    const proxy = '10.0.0.254';
    const desde = (ip: string, clave: string) =>
      ({ method: 'POST', url: '/api/v1/auth/sesion', payload: { correo: 'cio@pruebas.test', clave }, remoteAddress: proxy, headers: { 'x-forwarded-for': ip, 'x-forwarded-proto': 'https' } }) as const;

    /* Sin confiar en el proxy, todos parecen venir de él: los fallos de uno bloquean a todos */
    const sin = await entorno(undefined, { limiteIngreso: { maximo: 2, ventanaMs: 60_000 } });
    try {
      for (const ip of ['203.0.113.1', '203.0.113.2']) await sin.app.inject(desde(ip, 'Equivocada-123'));
      assert.equal((await sin.app.inject(desde('203.0.113.3', CLAVE_PRUEBA))).statusCode, 429);
    } finally {
      await sin.cerrar();
    }

    const con = await entorno(undefined, { limiteIngreso: { maximo: 2, ventanaMs: 60_000 }, confiarEnProxy: true });
    try {
      for (let i = 0; i < 2; i++) await con.app.inject(desde('203.0.113.1', 'Equivocada-123'));
      assert.equal((await con.app.inject(desde('203.0.113.1', CLAVE_PRUEBA))).statusCode, 429, 'la IP que falló sí queda frenada');
      const ok = await con.app.inject(desde('203.0.113.3', CLAVE_PRUEBA));
      assert.equal(ok.statusCode, 200, 'otra persona detrás del mismo proxy sí entra');
      assert.match(String(ok.headers['set-cookie']), /; Secure/);
      const ips = await con.db.query<{ ip: string }>(`select ip from sesion where ip in ('203.0.113.3', '${proxy}')`);
      assert.deepEqual(ips.rows.map((r) => r.ip), ['203.0.113.3'], 'la sesión guarda la IP real, no la del proxy');
    } finally {
      await con.cerrar();
    }
  });
});

describe('Contraseña temporal y cambio de contraseña', () => {
  it('con contraseña temporal solo puede ver su sesión y cambiarla; después entra normal', async () => {
    const nuevo = await E.pedir('POST', '/api/v1/usuarios', { correo: 'nueva@pruebas.test', nombre: 'Nueva', rol: 'gerente' });
    assert.equal(nuevo.estado, 201);
    const temporal = nuevo.cuerpo.claveTemporal as string;
    assert.match(temporal, /^[A-Za-z2-9]{4}-[A-Za-z2-9]{4}-[A-Za-z2-9]{4}-[A-Za-z2-9]{4}$/);
    assert.equal(nuevo.cuerpo.usuario.debeCambiarClave, true);

    const login = await entrar('nueva@pruebas.test', temporal);
    assert.equal(login.statusCode, 200);
    assert.equal(login.json().usuario.debeCambiarClave, true);
    const pedir = cliente(E.app, login.json().token);
    const bloqueado = await pedir('GET', '/api/v1/tableros');
    assert.equal(bloqueado.estado, 403);
    assert.match(bloqueado.cuerpo.error.mensaje, /cambiar su contraseña temporal/);
    assert.equal((await pedir('GET', '/api/v1/auth/yo')).estado, 200);

    const debil = await pedir('PUT', '/api/v1/auth/clave', { claveActual: temporal, claveNueva: 'nueva12345' });
    assert.equal(debil.estado, 400);
    assert.ok(debil.cuerpo.error.detalles.some((d: { mensaje: string }) => /correo/.test(d.mensaje)), 'no puede contener el correo');
    assert.equal((await pedir('PUT', '/api/v1/auth/clave', { claveActual: temporal, claveNueva: temporal })).estado, 400);
    const mala = await pedir('PUT', '/api/v1/auth/clave', { claveActual: 'No-es-la-2026', claveNueva: 'Gestion-TI-2027' });
    assert.equal(mala.estado, 400);
    assert.equal(mala.cuerpo.error.detalles[0].campo, 'claveActual');

    const ok = await pedir('PUT', '/api/v1/auth/clave', { claveActual: temporal, claveNueva: 'Gestion-TI-2027' });
    assert.equal(ok.estado, 200);
    assert.equal(ok.cuerpo.usuario.debeCambiarClave, false);
    assert.equal((await pedir('GET', '/api/v1/tableros')).estado, 200, 'la sesión en uso sigue abierta');
    assert.equal((await entrar('nueva@pruebas.test', temporal)).statusCode, 401, 'la temporal ya no sirve');
    assert.equal((await entrar('nueva@pruebas.test', 'Gestion-TI-2027')).statusCode, 200);
  });

  it('cambiar la contraseña cierra las otras sesiones de la persona', async () => {
    await E.pedir('POST', '/api/v1/usuarios', { correo: 'dos@pruebas.test', nombre: 'Dos sesiones', rol: 'analista', clave: 'Inicial-2026-z' });
    const a = cliente(E.app, (await entrar('dos@pruebas.test', 'Inicial-2026-z')).json().token);
    const b = cliente(E.app, (await entrar('dos@pruebas.test', 'Inicial-2026-z')).json().token);
    assert.equal((await a('PUT', '/api/v1/auth/clave', { claveActual: 'Inicial-2026-z', claveNueva: 'Segunda-2026-z' })).estado, 200);
    assert.equal((await a('GET', '/api/v1/auth/yo')).estado, 200);
    assert.equal((await b('GET', '/api/v1/auth/yo')).estado, 401);
  });
});

describe('Cabeceras de seguridad', () => {
  it('las respuestas de la API no se guardan en caché ni se pueden incrustar', async () => {
    const r = await E.pedir('GET', '/api/v1/tableros');
    assert.equal(r.cabeceras['cache-control'], 'no-store');
    assert.equal(r.cabeceras['x-content-type-options'], 'nosniff');
    assert.equal(r.cabeceras['x-frame-options'], 'DENY');
    assert.match(String(r.cabeceras['content-security-policy']), /frame-ancestors 'none'/);
  });
});
