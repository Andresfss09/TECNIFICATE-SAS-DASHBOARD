/** Contexto del caso: la empresa, su cadena de valor (que mejora con la madurez), DOFA y Porter. */
import { cadenaValor, REFERENCIA } from '@tecnificate/engine';
import { useState } from 'react';
import { Encabezado, Pill, Tarjeta } from '../componentes/ui';
import { useCorte } from '../estado/corte';

const ESTADO_ESLABON = { crit: 'Crítico', reg: 'Regular', ok: 'Adecuado' } as const;
const CUADRANTES = [
  ['F', 'Fortalezas'],
  ['O', 'Oportunidades'],
  ['D', 'Debilidades'],
  ['A', 'Amenazas'],
] as const;

export function Contexto() {
  const { tablero: t, R, mes } = useCorte();
  const cadena = cadenaValor(t, R, mes);
  const [factor, setFactor] = useState<string | null>(null);
  const e = REFERENCIA.empresa;
  const estrategias = REFERENCIA.estrategias.filter((x) => !factor || x.factores.includes(factor));

  return (
    <>
      <Encabezado titulo="Contexto de TECNIFICATE">El caso del que salen los datos. La cadena de valor cambia con el corte: cada eslabón mejora cuando suben sus criterios de madurez.</Encabezado>
      <div className="grid">
        <Tarjeta ancho={5} titulo="TECNIFICATE S.A.S." pista="Pyme de software de Girardot que vende soluciones SaaS a pymes, colegios y entidades públicas.">
          <dl className="ficha">
            {e.ficha.map(([k, v]) => (
              <div key={k} style={{ display: 'contents' }}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
            <dt>Misión</dt>
            <dd>{e.mision}</dd>
            <dt>Visión</dt>
            <dd>{e.vision}</dd>
          </dl>
        </Tarjeta>
        <Tarjeta ancho={7} titulo="Cadena de valor" pista={mes === 0 ? 'Mueva el corte para ver cómo mejora cada eslabón con el plan.' : `Estado al mes ${mes}. Los marcados como «mejoró» subieron frente a la línea base.`}>
          <div className="vc">
            <div className="ap">
              {cadena
                .filter((x) => x.tipo === 'apoyo')
                .map((x) => (
                  <div key={x.nombre} className={`lk ${x.estado}`} title={x.detalle}>
                    <b>
                      {x.nombre}
                      {x.mejoro && <span className="tag">mejoró</span>}
                    </b>
                    {ESTADO_ESLABON[x.estado]} · {x.criterios.join(', ')}
                  </div>
                ))}
            </div>
            <div className="pr">
              {cadena
                .filter((x) => x.tipo === 'primaria')
                .map((x) => (
                  <div key={x.nombre} className={`lk ${x.estado}`} title={x.detalle}>
                    <b>
                      {x.nombre}
                      {x.mejoro && <span className="tag">mejoró</span>}
                    </b>
                    {ESTADO_ESLABON[x.estado]} · {x.criterios.join(', ')}
                  </div>
                ))}
            </div>
          </div>
        </Tarjeta>
        <Tarjeta ancho={7} titulo="Matriz DOFA" pista="Haga clic en un factor para ver las estrategias que lo usan.">
          <div className="prin" style={{ gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>
            {CUADRANTES.map(([k, n]) => (
              <div key={k}>
                <b>{n}</b>
                <ul className="list">
                  {REFERENCIA.dofa[k].map((x) => (
                    <li key={x.id}>
                      <button className={`fila-btn ${factor === x.id ? 'sel' : ''}`} aria-pressed={factor === x.id} onClick={() => setFactor(factor === x.id ? null : x.id)} title={x.detalle}>
                        <b className="kid">{x.id}</b>
                        {x.titulo}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Tarjeta>
        <Tarjeta ancho={5} titulo="Estrategias" pista={factor ? `Las que usan ${factor}.` : 'Cruces de la matriz DOFA.'} acciones={factor && <button className="btn sm ghost" onClick={() => setFactor(null)}>Ver todas</button>}>
          <ul className="list">
            {estrategias.map((x) => (
              <li key={x.id}>
                <span>
                  <b className="kid">{x.id}</b>
                  {x.texto}
                </span>
                <Pill tono="acc">{x.factores.join(' + ')}</Pill>
              </li>
            ))}
          </ul>
        </Tarjeta>
        <Tarjeta ancho={12} titulo="Cinco fuerzas de Porter" pista="Intensidad de cada fuerza en el mercado de TECNIFICATE, de baja a alta.">
          <div className="rows">
            {REFERENCIA.porter.map((x) => (
              <div key={x.fuerza} className="row3" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr) minmax(0,2fr)' }}>
                <span>{x.fuerza}</span>
                <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className="bar" style={{ flex: 1 }} role="img" aria-label={`Intensidad ${['', 'baja', 'media', 'alta'][x.nivel]}`}>
                    <i style={{ width: `${(x.nivel / 3) * 100}%`, background: x.nivel >= 3 ? 'var(--crit)' : x.nivel === 2 ? 'var(--mod)' : 'var(--ok)' }} />
                  </span>
                  <span className="xs mut">{['', 'Baja', 'Media', 'Alta'][x.nivel]}</span>
                </span>
                <span className="mut sm" style={{ whiteSpace: 'normal' }}>
                  {x.detalle}
                </span>
              </div>
            ))}
          </div>
        </Tarjeta>
      </div>
    </>
  );
}
