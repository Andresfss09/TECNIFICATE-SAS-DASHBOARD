/**
 * Matriz de permisos: cada ruta de la API, probada con cada rol y sin sesión.
 *
 * La prueba no mantiene una lista propia de rutas: recorre la política de
 * seguridad/politica.ts y comprueba que la API responde de acuerdo con ella.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { construirApp } from '../src/app.js';
import { PERMISOS, permisosDe, tienePermiso, type Rol } from '../src/seguridad/permisos.js';
import { POLITICA } from '../src/seguridad/politica.js';
import { abrirSesion } from '../src/repos/usuarios.js';
import { AHORA, cliente, entorno, type Entorno } from './ayuda.js';

let E: Entorno;
let ruta: string;
before(async () => {
  E = await entorno();
  ruta = (await E.nuevoTablero()).ruta;
});
after(() => E.cerrar());

const ROLES: Rol[] = ['cio', 'gerente', 'analista'];
const reglas = Object.entries(POLITICA).map(([clave, regla]) => {
  const [metodo, plantilla] = clave.split(' ') as [string, string];
  return { clave, metodo, plantilla, regla };
});

/**
 * URL concreta para una plantilla. Las rutas que cambian datos apuntan a un
 * tablero que no existe: quien tiene permiso recibe 400 o 404, nunca 403, y no
 * se borra ni cambia nada de verdad.
 */
function url(plantilla: string, metodo: string): string {
  const tablero = metodo === 'GET' || plantilla.endsWith('/simulaciones') ? ruta.split('/').pop()! : randomUUID();
  return (
    '/api/v1' +
    plantilla
      .replace(':tableroId', tablero)
      .replace(':codigo', 'F1')
      .replace(/:(medicionId|evaluacionId|riesgoId)/, '999999')
      .replace(/:(escenarioId|usuarioId)/, randomUUID())
      .replace(':numero', '1')
  );
}

describe('Política de acceso', () => {
  it('cada ruta registrada tiene su regla y cada regla corresponde a una ruta', () => {
    for (const r of reglas) {
      assert.ok(E.app.hasRoute({ method: r.metodo as 'GET', url: `/api/v1${r.plantilla}` }), `${r.clave} está en la política pero no existe`);
    }
    assert.ok(reglas.length >= 60, `solo ${reglas.length} reglas`);
  });

  it('una ruta sin regla impide arrancar la aplicación (denegar por defecto)', async () => {
    const clave = 'GET /tableros/:tableroId/alertas';
    const regla = POLITICA[clave]!;
    delete POLITICA[clave];
    try {
      await assert.rejects(construirApp({ db: E.db, documentacion: false }), /GET \/tableros\/:tableroId\/alertas no tiene una regla de acceso/);
    } finally {
      POLITICA[clave] = regla;
    }
  });

  it('los roles siguen la separación de ISO/IEC 38500: cada rol puede lo del anterior y algo más', () => {
    const a = new Set(permisosDe('analista'));
    const g = new Set(permisosDe('gerente'));
    const c = new Set(permisosDe('cio'));
    assert.ok([...a].every((p) => g.has(p)) && g.size > a.size, 'gerente ⊃ analista');
    assert.ok([...g].every((p) => c.has(p)) && c.size > g.size, 'CIO ⊃ gerente');
    assert.equal(c.size, Object.keys(PERMISOS).length, 'el CIO tiene todos');
    assert.deepEqual([...a].sort(), ['historial:leer', 'seguimiento:registrar', 'tablero:leer']);
  });
});

describe('Cada ruta con cada rol', () => {
  for (const r of reglas) {
    it(r.clave, async () => {
      const cuerpo = r.metodo === 'GET' || r.metodo === 'DELETE' ? undefined : {};
      const direccion = url(r.plantilla, r.metodo);

      const anonimo = await E.sinSesion(r.metodo, direccion, cuerpo);
      if (r.regla === 'publica') assert.notEqual(anonimo.estado, 401, 'pública');
      else assert.equal(anonimo.estado, 401, 'sin sesión');

      for (const rol of ROLES) {
        /* Cerrar sesión cerraría la sesión compartida de la prueba: se usa una aparte */
        const pedir = r.clave === 'DELETE /auth/sesion' ? cliente(E.app, (await abrirSesion(E.db, E.usuarios[rol].id, AHORA, { ip: '', agente: '' })).token) : E.pedirComo(rol);
        const res = await pedir(r.metodo, direccion, cuerpo);
        const debe = typeof r.regla === 'string' || tienePermiso(rol, r.regla.permiso);
        if (debe) {
          assert.ok(![401, 403].includes(res.estado), `${rol} debería poder (${res.estado}: ${res.texto.slice(0, 160)})`);
        } else {
          assert.equal(res.estado, 403, `${rol} no debería poder (${res.estado})`);
          assert.equal(res.cuerpo.error.codigo, 'prohibido');
          assert.match(res.cuerpo.error.mensaje, /requiere el permiso/);
        }
      }
    });
  }
});

describe('Permisos por campo', () => {
  it('el analista registra el avance real de una acción, pero no le cambia fechas ni responsable', async () => {
    const pedir = E.pedirComo('analista');
    assert.equal((await pedir('PATCH', `${ruta}/acciones/I-01`, { avanceReal: 15 })).estado, 200);
    const r = await pedir('PATCH', `${ruta}/acciones/I-01`, { avanceReal: 20, fin: 9, responsable: 'Otro' });
    assert.equal(r.estado, 403);
    assert.deepEqual(
      r.cuerpo.error.detalles.map((d: { campo: string }) => d.campo).sort(),
      ['fin', 'responsable'],
    );
    assert.match(r.cuerpo.error.detalles[0].mensaje, /plan:editar \(CIO y Gerente\)/);
    /* Rechazo completo: tampoco se guardó el avance que sí podía cambiar */
    assert.equal((await pedir('GET', `${ruta}/acciones/I-01`)).cuerpo.avanceReal, 15);
    assert.equal((await E.pedirComo('gerente')('PATCH', `${ruta}/acciones/I-01`, { fin: 9 })).estado, 200);
  });

  it('criterios: el analista registra el nivel observado, el gerente vincula acciones y solo el CIO fija metas y riesgos', async () => {
    const c = `${ruta}/criterios/C01`;
    assert.equal((await E.pedirComo('analista')('PATCH', c, { nivelActual: 2, evidencia: 'Acta de comité' })).estado, 200);
    assert.equal((await E.pedirComo('analista')('PATCH', c, { accionesIds: ['I-01'] })).estado, 403);
    assert.equal((await E.pedirComo('gerente')('PATCH', c, { accionesIds: ['I-01'] })).estado, 200);
    const meta = await E.pedirComo('gerente')('PATCH', c, { nivelMeta: 5, riesgo: 1 });
    assert.equal(meta.estado, 403);
    assert.match(meta.cuerpo.error.detalles[0].mensaje, /gobierno:editar \(CIO\)/);
    assert.equal((await E.pedir('PATCH', c, { nivelMeta: 5, riesgo: 1 })).estado, 200);
  });

  it('los permisos se revisan antes que los datos: sin permiso es 403 aunque el cuerpo sea inválido', async () => {
    const r = await E.pedirComo('analista')('PATCH', `${ruta}/pesos`, { F: 'mucho' });
    assert.equal(r.estado, 403);
  });
});

describe('Cambios de rol y de estado', () => {
  it('un cambio de rol rige desde la siguiente petición, sin volver a iniciar sesión', async () => {
    const nuevo = await E.pedir('POST', '/api/v1/usuarios', { correo: 'ascenso@pruebas.test', nombre: 'Ascenso', rol: 'analista', clave: 'Subida-2026-ab' });
    assert.equal(nuevo.estado, 201, nuevo.texto);
    const id = nuevo.cuerpo.usuario.id;
    await E.db.query('update usuario set debe_cambiar_clave = false where id = $1', [id]);
    const login = await E.app.inject({ method: 'POST', url: '/api/v1/auth/sesion', payload: { correo: 'ascenso@pruebas.test', clave: 'Subida-2026-ab' } });
    const pedir = cliente(E.app, login.json().token);
    assert.equal((await pedir('PATCH', `${ruta}/riesgos/999999`, { probabilidad: 2 })).estado, 403);
    assert.equal((await E.pedir('PATCH', `/api/v1/usuarios/${id}`, { rol: 'gerente' })).estado, 200);
    assert.equal((await pedir('PATCH', `${ruta}/riesgos/999999`, { probabilidad: 2 })).estado, 404, 'ya es gerente: llega a buscar el riesgo');
    assert.equal((await E.pedir('PATCH', `/api/v1/usuarios/${id}`, { activo: false })).estado, 200);
    assert.equal((await pedir('GET', '/api/v1/tableros')).estado, 401, 'desactivado: sus sesiones se cerraron');
  });
});
