/**
 * Pruebas de integración del módulo unificado SGIA y Evaluador IA (OCDE · USC):
 * esquema `sgia`, semilla, RBAC, deriva PSI + recalibración, escaneo PII,
 * evaluador persistente, cadena criptográfica SHA-256, CSV y transmisión SSE en vivo.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { entorno, type Entorno } from './ayuda.js';

let E: Entorno;

before(async () => {
  E = await entorno();
});
after(() => E.cerrar());

describe('SGIA y Evaluador de Gobernanza IA (REST, RBAC, SHA-256 y SSE)', () => {
  it('requiere sesión autenticada y entrega el estado inicial sembrado en el esquema sgia', async () => {
    const anon = await E.sinSesion('GET', '/api/v1/sgia/estado');
    assert.equal(anon.estado, 401);

    const res = await E.pedir<any>('GET', '/api/v1/sgia/estado');
    assert.equal(res.estado, 200);
    assert.equal(res.cuerpo.sistemas.length, 4);
    assert.equal(res.cuerpo.preguntasEvaluador.length, 30);
    assert.equal(res.cuerpo.evaluador.respuestas.length, 30);
    assert.equal(res.cuerpo.conjuntosDatos.length, 4);
    assert.equal(res.cuerpo.riesgosIa.length, 6);
    assert.equal(res.cuerpo.equidad.length, 6);
    assert.equal(res.cuerpo.cumplimiento.length, 8);
    assert.equal(res.cuerpo.hojaRutaIa.length, 7);
    assert.ok(res.cuerpo.bitacora.length >= 2);
  });

  it('impide mutaciones SGIA al rol analista (403) y valida la cadena SHA-256 inicial', async () => {
    const analista = E.pedirComo('analista');
    const bloqueado = await analista('POST', '/api/v1/sgia/simular-deriva', { sistemaCodigo: 'SIA-01' });
    assert.equal(bloqueado.estado, 403);

    const ver = await analista<{ valida: boolean; entradas: number; cabeza?: string }>('GET', '/api/v1/sgia/bitacora/verificar');
    assert.equal(ver.estado, 200);
    assert.equal(ver.cuerpo.valida, true);
    assert.ok(ver.cuerpo.entradas >= 2);
    assert.match(ver.cuerpo.cabeza ?? '', /^[0-9a-f]{64}$/);
  });

  it('conmuta y restaura respaldo determinista y ejecuta verificación PII', async () => {
    const on = await E.pedir<any>('PATCH', '/api/v1/sgia/sistemas/SIA-01/respaldo', { activar: true });
    assert.equal(on.estado, 200);
    assert.equal(on.cuerpo.respaldo, true);
    assert.equal(on.cuerpo.estado, 'fallback');

    const off = await E.pedir<any>('PATCH', '/api/v1/sgia/sistemas/SIA-01/respaldo', { activar: false });
    assert.equal(off.estado, 200);
    assert.equal(off.cuerpo.respaldo, false);

    const scan = await E.pedir<any[]>('POST', '/api/v1/sgia/datos/escanear', {});
    assert.equal(scan.estado, 200);
    assert.equal(scan.cuerpo.length, 4);
    assert.ok(scan.cuerpo.every((d) => d.hallazgos === 0));
  });

  it('inyecta deriva PSI > 0,25, genera recalibración pendiente y al aprobarla restablece la deriva', async () => {
    const sim = await E.pedir<{ ok: boolean; sistemaCodigo: string }>('POST', '/api/v1/sgia/simular-deriva', {
      sistemaCodigo: 'SIA-01',
    });
    assert.equal(sim.estado, 200);
    assert.equal(sim.cuerpo.ok, true);

    const est1 = await E.pedir<any>('GET', '/api/v1/sgia/estado');
    const sia1 = est1.cuerpo.sistemas.find((s: any) => s.codigo === 'SIA-01');
    assert.ok((sia1.derivaPsi ?? 0) >= 0.25, `Esperaba PSI >= 0.25 y fue ${sia1.derivaPsi}`);
    assert.equal(sia1.estado, 'alerta');

    const recal = est1.cuerpo.decisiones.find(
      (d: any) => d.sistemaCodigo === 'SIA-01' && d.accion === 'recalibrate' && d.estado === 'pendiente',
    );
    assert.ok(recal, 'Debe crearse una decisión de recalibración pendiente al superar PSI 0,25');

    const aprobada = await E.pedir<any>('POST', `/api/v1/sgia/decisiones/${recal.codigo}/aprobar`, {
      nota: 'Recalibración validada por comité CIO en prueba',
    });
    assert.equal(aprobada.estado, 200);
    assert.equal(aprobada.cuerpo.estado, 'aprobada');

    const est2 = await E.pedir<any>('GET', '/api/v1/sgia/estado');
    const sia2 = est2.cuerpo.sistemas.find((s: any) => s.codigo === 'SIA-01');
    assert.ok((sia2.derivaPsi ?? 1) < 0.25, `Tras aprobar recalibración PSI debe bajar de 0.25 y fue ${sia2.derivaPsi}`);
  });

  it('crea y rechaza decisiones del comité y persiste evaluación OCDE · USC', async () => {
    const creada = await E.pedir<any>('POST', '/api/v1/sgia/decisiones', {
      sistemaCodigo: 'SIA-02',
      titulo: 'Ampliar cobertura de auditoría Fairlearn en sede rural',
      justificacion: 'Reducir brecha territorial por debajo del 3 %',
      marco: 'ISO/IEC 42001 · Fairlearn',
      prioridad: 'Media',
    });
    assert.equal(creada.estado, 201);
    assert.equal(creada.cuerpo.estado, 'pendiente');

    const rechazada = await E.pedir<any>('POST', `/api/v1/sgia/decisiones/${creada.cuerpo.codigo}/rechazar`, {
      nota: 'Reprogramada para fase de consolidación',
    });
    assert.equal(rechazada.estado, 200);
    assert.equal(rechazada.cuerpo.estado, 'rechazada');

    const respuestas = Array.from({ length: 30 }, (_, i) => (i % 4) as number);
    const saved = await E.pedir<any>('PUT', '/api/v1/sgia/evaluador', {
      escenario: 'personalizado',
      sector: 'Industrial',
      respuestas,
    });
    assert.equal(saved.estado, 200);
    assert.equal(saved.cuerpo.sector, 'Industrial');
    assert.deepEqual(saved.cuerpo.respuestas, respuestas);

    const est = await E.pedir<any>('GET', '/api/v1/sgia/estado');
    assert.equal(est.cuerpo.evaluador.escenario, 'personalizado');
    assert.equal(est.cuerpo.evaluador.sector, 'Industrial');
  });

  it('mantiene íntegra la cadena SHA-256 tras todas las mutaciones y exporta CSV con BOM UTF-8', async () => {
    const ver = await E.pedir<{ valida: boolean; entradas: number; cabeza?: string }>('GET', '/api/v1/sgia/bitacora/verificar');
    assert.equal(ver.estado, 200);
    assert.equal(ver.cuerpo.valida, true);
    assert.ok(ver.cuerpo.entradas >= 7);

    const csv = await E.pedir<string>('GET', '/api/v1/sgia/bitacora.csv');
    assert.equal(csv.estado, 200);
    assert.match(String(csv.cabeceras['content-type'] ?? ''), /text\/csv/);
    assert.ok(csv.texto.startsWith('\ufeffid,fecha,actor,ambito,accion,detalle,hash_anterior,hash'));
    assert.ok(csv.texto.split(/\r?\n/).length >= 8);
  });

  it('emite eventos SSE en /api/v1/sgia/eventos cuando cambia el estado SGIA o el evaluador', async () => {
    const ping = await E.pedir<{ ok: boolean; clientes: number; ts: string }>('GET', '/api/v1/sgia/eventos');
    assert.equal(ping.estado, 200);
    assert.equal(ping.cuerpo.ok, true);

    const srv = await entorno(undefined, { web: '' });
    try {
      const dir = await srv.app.listen({ port: 0, host: '127.0.0.1' });
      const token = srv.usuarios.cio.token;
      const ctrl = new AbortController();

      const streamRes = await fetch(`${dir}/api/v1/sgia/eventos?token=${encodeURIComponent(token)}`, {
        headers: { accept: 'text/event-stream' },
        signal: ctrl.signal,
      });
      assert.equal(streamRes.status, 200);
      assert.match(streamRes.headers.get('content-type') ?? '', /text\/event-stream/);

      const reader = streamRes.body!.getReader();
      const decoder = new TextDecoder();
      let recibido = '';
      const leerHasta = async (patron: RegExp) => {
        const limite = Date.now() + 5000;
        while (!patron.test(recibido)) {
          if (Date.now() > limite) throw new Error(`Tiempo agotado esperando ${patron}. Recibido:\n${recibido}`);
          const { value, done } = await reader.read();
          if (done) break;
          recibido += decoder.decode(value, { stream: true });
        }
      };

      await leerHasta(/event: conectado/);

      const putEval = await fetch(`${dir}/api/v1/sgia/evaluador`, {
        method: 'PUT',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          escenario: 'tobe',
          sector: 'Comercial',
          respuestas: Array(30).fill(3),
        }),
      });
      assert.equal(putEval.status, 200);

      await leerHasta(/event: evaluador/);
      await leerHasta(/event: bitacora/);
      assert.match(recibido, /"sector":"Comercial"/);

      ctrl.abort();
      await reader.cancel().catch(() => undefined);
    } finally {
      await srv.cerrar();
    }
  });
});
