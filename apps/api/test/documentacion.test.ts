/** La documentación OpenAPI se genera de los mismos esquemas que validan las peticiones. */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { entorno, type Entorno } from './ayuda.js';

let E: Entorno;
before(async () => (E = await entorno()));
after(() => E.cerrar());

describe('Documentación OpenAPI', () => {
  it('describe todas las rutas, cada una con su grupo y resumen', async () => {
    const r = await E.pedir('GET', '/docs/json');
    assert.equal(r.estado, 200);
    const doc = r.cuerpo;
    assert.equal(doc.openapi.startsWith('3.'), true);
    const operaciones = Object.entries(doc.paths as Record<string, Record<string, { tags?: string[]; summary?: string }>>).flatMap(([ruta, ops]) =>
      Object.entries(ops).map(([metodo, op]) => ({ ruta, metodo, op })),
    );
    assert.ok(operaciones.length >= 40, `hay ${operaciones.length} operaciones`);
    for (const { ruta, metodo, op } of operaciones) {
      assert.ok(ruta.startsWith('/api/v1/'), ruta);
      assert.ok(op.tags?.length, `${metodo} ${ruta} sin grupo`);
      assert.ok(op.summary, `${metodo} ${ruta} sin resumen`);
    }
  });

  it('documenta cómo autenticarse y qué permiso pide cada operación', async () => {
    const doc = (await E.pedir('GET', '/docs/json')).cuerpo;
    assert.deepEqual(Object.keys(doc.components.securitySchemes).sort(), ['cookie', 'token']);
    assert.equal(doc.components.securitySchemes.token.scheme, 'bearer');
    assert.deepEqual(doc.security, [{ token: [] }, { cookie: [] }]);
    for (const [ruta, ops] of Object.entries(doc.paths as Record<string, Record<string, { description?: string; security?: unknown[] }>>)) {
      for (const [metodo, op] of Object.entries(ops)) {
        assert.match(op.description ?? '', /\*\*Acceso:\*\* /, `${metodo} ${ruta} no dice quién puede usarla`);
        if (/público/.test(op.description!)) assert.deepEqual(op.security, [], `${metodo} ${ruta} es pública`);
      }
    }
    assert.match(doc.paths['/api/v1/tableros/{tableroId}/pesos'].patch.description, /permiso `gobierno:editar` \(CIO\)/);
    assert.match(doc.paths['/api/v1/auth/sesion'].post.description, /público, sin sesión/);
  });

  it('documenta los cuerpos con sus restricciones', async () => {
    const doc = (await E.pedir('GET', '/docs/json')).cuerpo;
    const cuerpo = doc.paths['/api/v1/tableros/{tableroId}/acciones/{codigo}'].patch.requestBody.content['application/json'].schema;
    assert.equal(cuerpo.properties.inicio.minimum, 1);
    assert.equal(cuerpo.properties.inicio.maximum, 36);
    assert.equal(cuerpo.additionalProperties, false);
  });

  it('la página interactiva carga', async () => {
    const r = await E.app.inject({ method: 'GET', url: '/docs/' });
    assert.ok([200, 302].includes(r.statusCode));
    const raiz = await E.pedir('GET', '/');
    assert.equal(raiz.cuerpo.documentacion, '/docs');
  });
});
