/**
 * Evaluador de Gobernanza de IA (OCDE · USC · CONPES 4144): instrumento de 30 preguntas
 * ponderado por sector, escenarios AS-IS / TO-BE y guardado persistente en PostgreSQL.
 */
import { nf } from '@tecnificate/engine';
import { useEffect, useMemo, useState } from 'react';
import {
  calcularEvaluadorIa,
  CATEGORIAS_EVALUADOR,
  NIVELES_EVALUADOR,
  useEstadoSgia,
  useMutacionesSgia,
  type CategoriaEvaluador,
  type EscenarioEvaluador,
  type SectorEvaluador,
} from '../api/sgia';
import { Cargando, Encabezado, Pill, Tarjeta, Vacio } from '../componentes/ui';
import { useSesion } from '../sesion/Sesion';

const MARCOS_NORMATIVOS = [
  ['ISO/IEC 42001:2023', 'Sistema de gestión de IA', 'Política de IA, evaluación de riesgos y controles del Anexo A sobre ERP Apolo, Apolo Académico y flujos n8n.'],
  ['ISO/IEC 23894 · NIST AI RMF', 'Gestión de riesgos de IA', 'Sesgo, deriva de datos, alucinaciones y explicabilidad SHAP en el predictor estudiantil y triaje de tickets.'],
  ['ISO/IEC 27001 · 27090/27091', 'Seguridad y privacidad', 'Anonimización PII en n8n, cifrado AES-256, control de acceso RBAC y defensa contra inyección de instrucciones.'],
  ['ISO/IEC 38507 · 38500:2024', 'Gobierno corporativo de TI', 'Ciclo Evaluar–Dirigir–Monitorear del Gerente General / CIO con seguimiento continuo en la consola.'],
  ['ISO/IEC 42005 · 5338 · 42006', 'Impacto, ciclo de vida y auditoría', 'Evaluación de impacto previa al despliegue sobre datos de menores y ciclo de vida en 7 etapas.'],
  ['NIS2 · EU AI Act · CONPES 4144', 'Regulación y política nacional', 'Clasificación por nivel de riesgo, Ley 1581 de 2012 y equidad territorial entre sedes rurales y urbanas.'],
  ['ITIL v4 · COBIT 2019 · ISO/IEC 20000-1', 'Gestión de servicios TI', 'Incidentes, habilitación de cambios, continuidad con respaldo determinista y acuerdos SLA con proveedores.'],
] as const;

const VALORES = [0, 25, 50, 100] as const;
const pct = (v: number, dec = 2) => `${nf(v, dec)} %`;

export function EvaluadorIA() {
  const q = useEstadoSgia();
  const mut = useMutacionesSgia();
  const { puede } = useSesion();
  const puedeGuardar = puede('seguimiento:registrar');

  const [escenario, setEscenario] = useState<EscenarioEvaluador>('asis');
  const [sector, setSector] = useState<SectorEvaluador>('Servicios');
  const [respuestas, setRespuestas] = useState<number[]>([]);
  const [categoria, setCategoria] = useState<'ALL' | CategoriaEvaluador>('ALL');
  const [busqueda, setBusqueda] = useState('');
  const [sucio, setSucio] = useState(false);

  useEffect(() => {
    if (!q.data || sucio) return;
    setEscenario(q.data.evaluador.escenario);
    setSector(q.data.evaluador.sector);
    setRespuestas(q.data.evaluador.respuestas);
  }, [q.data, sucio]);

  const preguntas = q.data?.preguntasEvaluador ?? [];
  const res = useMemo(() => calcularEvaluadorIa(preguntas, respuestas, sector), [preguntas, respuestas, sector]);

  const visibles = useMemo(() => {
    const t = busqueda.trim().toLowerCase();
    return preguntas
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => (categoria === 'ALL' ? true : p.cat_key === categoria))
      .filter(
        ({ p }) =>
          !t ||
          p.text.toLowerCase().includes(t) ||
          p.evidencia_tecnificate.toLowerCase().includes(t) ||
          p.meta_tobe.toLowerCase().includes(t) ||
          p.iso_cross.toLowerCase().includes(t),
      );
  }, [preguntas, categoria, busqueda]);

  if (q.isPending) return <Cargando texto="Cargando Evaluador de Gobernanza de IA…" />;
  if (q.error) return <p className="err">{q.error.message}</p>;

  const elegirEscenario = (nuevo: 'asis' | 'tobe') => {
    setEscenario(nuevo);
    setRespuestas(preguntas.map((p) => (nuevo === 'asis' ? p.asis_idx : p.tobe_idx)));
    setSucio(true);
  };

  const cambiarRespuesta = (idx: number, val: number) => {
    setEscenario('personalizado');
    setRespuestas((prev) => prev.map((x, j) => (j === idx ? val : x)));
    setSucio(true);
  };

  const guardar = () => {
    mut.guardarEvaluador.mutate(
      { escenario, sector, respuestas },
      { onSuccess: () => setSucio(false) },
    );
  };

  const exportarCsv = () => {
    const filas = [['N', 'Marco', 'Pregunta', 'Respuesta', 'Puntaje']].concat(
      preguntas.map((p, i) => [
        String(p.id),
        p.cat_label,
        p.text,
        p.options[respuestas[i] ?? p.asis_idx] ?? '',
        `${VALORES[respuestas[i] ?? p.asis_idx] ?? 0}%`,
      ]),
    );
    const csv = filas.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'evaluacion_gobernanza_ia_tecnificate.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const diff = res.global - res.globalBase;

  return (
    <>
      <Encabezado
        titulo="Evaluador de Gobernanza de IA (OCDE · USC)"
        acciones={
          <>
            <div className="seg" role="group" aria-label="Escenario del evaluador">
              <button aria-pressed={escenario === 'asis'} onClick={() => elegirEscenario('asis')}>
                Diagnóstico actual (AS-IS)
              </button>
              <button aria-pressed={escenario === 'tobe'} onClick={() => elegirEscenario('tobe')}>
                Meta a 18 meses (TO-BE)
              </button>
            </div>
            <select
              className="inp"
              style={{ width: 'auto' }}
              aria-label="Sector económico"
              value={sector}
              onChange={(e) => {
                setSector(e.target.value as SectorEvaluador);
                setSucio(true);
              }}
            >
              <option value="Servicios">Sector Servicios</option>
              <option value="Industrial">Sector Industrial</option>
              <option value="Comercial">Sector Comercial</option>
            </select>
            <button type="button" className="btn sm" onClick={exportarCsv}>
              Exportar CSV
            </button>
            <button type="button" className="btn sm" onClick={() => window.print()}>
              Imprimir vista
            </button>
            {puedeGuardar && (
              <button className="btn sm pri" disabled={!sucio || mut.guardarEvaluador.isPending} onClick={guardar}>
                {mut.guardarEvaluador.isPending ? 'Guardando…' : sucio ? 'Guardar cambios en BD' : 'Guardado en BD'}
              </button>
            )}
          </>
        }
      >
        Instrumento diagnóstico de 30 preguntas alineado a ISO/IEC 42001, EU AI Act, ISO/IEC 23894, ISO/IEC 27090 y CONPES 4144. Guardado por {q.data.evaluador.actualizadoPor}.
      </Encabezado>

      <div className="tiles-4">
        <div className="tile">
          <span className="lbl">Puntaje global ponderado</span>
          <b className="val">{pct(res.global)}</b>
          <div className="sgia-track">
            <i style={{ width: `${Math.min(100, res.global)}%`, background: 'var(--ok)' }} />
            <u style={{ left: `${Math.min(100, res.globalMeta)}%` }} />
          </div>
          <span className="ft">
            Sector {sector.toLowerCase()} · meta {pct(res.globalMeta)} ({diff >= 0 ? `+${nf(diff, 1)}` : nf(diff, 1)} pp)
          </span>
        </div>

        <div className="tile">
          <span className="lbl">Nivel de madurez IA</span>
          <b className="val">
            Nivel {res.indiceNivel} · {res.nivel[1]}
          </b>
          <div className="lvl-bars" aria-label={`Nivel ${res.indiceNivel} de 5`}>
            {NIVELES_EVALUADOR.map((_, i) => (
              <i key={i} className={i < res.indiceNivel ? 'on' : ''} />
            ))}
          </div>
          <span className="ft">{res.nivel[2]}</span>
        </div>

        <div className="tile">
          <span className="lbl">Promedio simple (30 preguntas)</span>
          <b className="val">{pct(res.simple)}</b>
          <div className="stack" aria-label="Distribución de respuestas">
            <i style={{ width: `${(res.conteos[3]! / 30) * 100}%`, background: 'var(--ok)' }} />
            <i style={{ width: `${(res.conteos[2]! / 30) * 100}%`, background: 'var(--accent)' }} />
            <i style={{ width: `${(res.conteos[1]! / 30) * 100}%`, background: 'var(--mod)' }} />
            <i style={{ width: `${(res.conteos[0]! / 30) * 100}%`, background: '#CBD5E1' }} />
          </div>
          <span className="ft">
            {res.conteos[3]! + res.conteos[2]!} con avance ≥ 50 % · {res.conteos[3]} en 100 %
          </span>
        </div>

        <div className="tile">
          <span className="lbl">Gobierno TI · ISO/IEC 38500</span>
          <b className="val">38,71 %</b>
          <div className="sgia-track">
            <i style={{ width: '38.71%' }} />
            <u style={{ left: '80.65%' }} />
          </div>
          <span className="ft">Diagnóstico EIS base · Meta PETI: 80,65 %</span>
        </div>
      </div>

      <div className="grid" style={{ marginTop: 14 }}>
        <Tarjeta ancho={7} titulo="Cumplimiento por marco de referencia" pista="La marca vertical sobre cada pista indica la meta a 18 meses para el escenario TO-BE.">
          <div className="rows">
            {CATEGORIAS_EVALUADOR.map(([k, nombre, norma]) => (
              <div key={k} className="row3">
                <span>
                  <b>{nombre}</b>
                  <span className="kind">
                    {norma} · peso {Math.round(res.pesos[k] * 100)} %
                  </span>
                </span>
                <div className="sgia-track">
                  <i style={{ width: `${Math.min(100, res.actual[k])}%` }} />
                  <u style={{ left: `${Math.min(100, res.meta[k])}%` }} />
                </div>
                <b>{nf(res.actual[k], 1)} %</b>
              </div>
            ))}
          </div>
        </Tarjeta>

        <Tarjeta ancho={5} titulo="Escala de madurez institucional" pista="Instrumento oficial USC · OCDE.AI.">
          <div className="scroll-x">
            <table className="t">
              <thead>
                <tr>
                  <th>Rango</th>
                  <th>Nivel</th>
                  <th>Descripción operativa</th>
                </tr>
              </thead>
              <tbody>
                {NIVELES_EVALUADOR.map(([tope, nombre, desc], i) => {
                  const activa = i + 1 === res.indiceNivel;
                  return (
                    <tr key={nombre} className={activa ? 'sel' : ''}>
                      <td className="n">
                        {i === 0 ? 0 : NIVELES_EVALUADOR[i - 1]![0] + 1}–{tope} %
                      </td>
                      <td>
                        <b>{nombre}</b>
                      </td>
                      <td className="mut">{desc}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Tarjeta>

        <Tarjeta ancho={12} titulo="Instrumento diagnóstico de 30 preguntas" pista="Escala: a) 0 % · b) 25 % · c) 50 % · d) 100 %. Cambie cualquier respuesta y guarde en la base de datos.">
          <div className="filters">
            <input
              type="search"
              placeholder="Buscar por pregunta, norma ISO o evidencia…"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
            <div className="seg wrapy" role="group" aria-label="Filtrar por marco">
              <button aria-pressed={categoria === 'ALL'} onClick={() => setCategoria('ALL')}>
                Todas ({preguntas.length})
              </button>
              {CATEGORIAS_EVALUADOR.map(([k, nombre]) => (
                <button key={k} aria-pressed={categoria === k} onClick={() => setCategoria(k)}>
                  {nombre}
                </button>
              ))}
            </div>
          </div>

          {!visibles.length ? (
            <Vacio>Ninguna pregunta coincide con ese filtro.</Vacio>
          ) : (
            <div className="scroll-x">
              <table className="t">
                <thead>
                  <tr>
                    <th className="n">N.º</th>
                    <th>Marco</th>
                    <th>Pregunta y sustento</th>
                    <th style={{ minWidth: 230 }}>Respuesta</th>
                    <th className="n">Puntaje</th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.map(({ p, i }) => {
                    const sel = respuestas[i] ?? p.asis_idx;
                    const puntaje = VALORES[sel] ?? 0;
                    return (
                      <tr key={p.id}>
                        <td className="n">
                          <span className="kid">{p.id}</span>
                        </td>
                        <td>
                          <b>{p.cat_label}</b>
                          <span className="kind">{p.iso_cross}</span>
                        </td>
                        <td>
                          <b>{p.text}</b>
                          <span className="kind">{p.evidencia_tecnificate}</span>
                          <span className="kind" style={{ color: 'var(--accent)' }}>
                            Meta 18 m: {p.meta_tobe}
                          </span>
                        </td>
                        <td>
                          <select
                            className="inp"
                            aria-label={`Respuesta pregunta ${p.id}`}
                            value={sel}
                            disabled={!puedeGuardar}
                            onChange={(e) => cambiarRespuesta(i, Number(e.target.value))}
                          >
                            {p.options.map((opt, j) => (
                              <option key={j} value={j}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="n">
                          <Pill tono={puntaje >= 100 ? 'ok' : puntaje >= 50 ? 'acc' : puntaje >= 25 ? 'mod' : 'crit'}>
                            {puntaje} %
                          </Pill>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Tarjeta>

        <Tarjeta ancho={12} titulo="Marcos normativos aplicados en TECNIFICATE S.A.S." pista="Articulación entre estándares internacionales, política nacional y operación SaaS.">
          <div className="scroll-x">
            <table className="t">
              <thead>
                <tr>
                  <th>Marco o estándar</th>
                  <th>Alcance técnico</th>
                  <th>Aplicación en la organización</th>
                </tr>
              </thead>
              <tbody>
                {MARCOS_NORMATIVOS.map(([m, alc, apl]) => (
                  <tr key={m}>
                    <td>
                      <b>{m}</b>
                    </td>
                    <td className="mut">{alc}</td>
                    <td className="mut">{apl}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Tarjeta>
      </div>
    </>
  );
}
