/**
 * El simulador: ajusta el escenario y todas las vistas se recalculan en el acto con
 * el motor del navegador. Nada se guarda hasta que un gerente o el CIO decide
 * guardar el escenario con un nombre.
 */
import { nf, REFERENCIA } from '@tecnificate/engine';
import { useState, type ReactNode } from 'react';
import { useEditar } from '../api/consultas';
import { Dialogo } from '../componentes/Dialogo';
import { Campo, ErrorFormulario, Pie, useEnvio } from '../componentes/Formulario';
import { useCorte, type Ajustes } from '../estado/corte';
import { useSesion } from '../sesion/Sesion';

function Deslizador(p: { etiqueta: string; valor: number; min: number; max: number; paso: number; unidad: string; ayuda: string; alCambiar: (v: number) => void }) {
  return (
    <div className="sl">
      <label>
        <span>{p.etiqueta}</span>
        <b>
          {p.valor}
          {p.unidad}
        </b>
      </label>
      <input type="range" min={p.min} max={p.max} step={p.paso} value={p.valor} aria-label={p.etiqueta} onChange={(e) => p.alCambiar(Number(e.target.value))} />
      <small>{p.ayuda}</small>
    </div>
  );
}

function Delta({ etiqueta, valor, plan, decimales = 0, unidad = '' }: { etiqueta: string; valor: number | null; plan: number | null; decimales?: number; unidad?: string }): ReactNode {
  if (valor == null || plan == null) return null;
  const d = valor - plan;
  return (
    <span className="delta">
      {etiqueta} <b>{nf(valor, decimales)}{unidad}</b>
      {Math.abs(d) >= 0.5 * 10 ** -decimales && (
        <b className={d > 0 ? 'up' : 'down'}>
          {d > 0 ? '+' : '−'}
          {nf(Math.abs(d), decimales)}
        </b>
      )}
    </span>
  );
}

export function Simulador() {
  const c = useCorte();
  const { puede } = useSesion();
  const editar = useEditar(c.datos.info.id);
  const [guardar, setGuardar] = useState(false);
  const [nombre, setNombre] = useState('');
  const envio = useEnvio();
  const e = c.escenario;
  const t = c.tablero;
  const m = c.mes;
  const ajustar = (a: Ajustes) => c.ajustar(a);
  const guardado = c.escenarios.find((x) => x.id === c.escRef && !x.predefinido);
  const cuerpo = { ritmo: e.ritmo, retraso: e.retraso, efectividad: e.efectividad, sobrecosto: e.sobrecosto, fases: e.fases, proyectos: e.proyectos };

  return (
    <div className="simp" role="region" aria-label="Simulador de escenarios">
      <div className="wrap simp-in">
        <Deslizador etiqueta="Ritmo de ejecución" valor={e.ritmo} min={40} max={150} paso={5} unidad=" %" ayuda="Qué tan rápido avanza el equipo frente al plan." alCambiar={(v) => ajustar({ ritmo: v })} />
        <Deslizador etiqueta="Retraso de inicio" valor={e.retraso} min={0} max={12} paso={1} unidad=" m" ayuda="Meses que se corre el arranque de cada acción." alCambiar={(v) => ajustar({ retraso: v })} />
        <Deslizador etiqueta="Efectividad" valor={e.efectividad} min={50} max={120} paso={5} unidad=" %" ayuda="Cuánto del efecto esperado llega a los indicadores." alCambiar={(v) => ajustar({ efectividad: v })} />
        <Deslizador etiqueta="Sobrecosto" valor={e.sobrecosto} min={0} max={50} paso={5} unidad=" %" ayuda="Gasto adicional sobre el presupuesto del PETI." alCambiar={(v) => ajustar({ sobrecosto: v })} />
        <Deslizador
          etiqueta="Exigencia de las metas"
          valor={t.parametros.exigenciaMetas}
          min={50}
          max={150}
          paso={5}
          unidad=" %"
          ayuda="Sube o baja todas las metas del scorecard a la vez. Solo simula: no cambia el tablero."
          alCambiar={(v) => ajustar({ exigencia: v })}
        />
        <div className="simp-row">
          <span className="mut">Qué se financia:</span>
          {[1, 2, 3, 4].map((f) => (
            <button key={f} className="tog" aria-pressed={e.fases[f] !== false} onClick={() => ajustar({ fases: { ...e.fases, [f]: e.fases[f] === false } })} title={`Fase ${f}: ${REFERENCIA.fases[f]}`}>
              Fase {f}
            </button>
          ))}
          {t.proyectos.map((p) => (
            <button key={p.id} className="tog" aria-pressed={e.proyectos[p.id] !== false} onClick={() => ajustar({ proyectos: { ...e.proyectos, [p.id]: e.proyectos[p.id] === false } })} title={p.nombre}>
              {p.corto || p.id}
            </button>
          ))}
        </div>
        <div className="simp-row" aria-live="polite">
          <span className="mut">Al mes {m}, frente al plan:</span>
          <Delta etiqueta="Madurez" valor={c.R.madurez[m]!.general} plan={c.RP.madurez[m]!.general} decimales={2} />
          <Delta etiqueta="Diagnóstico BSC" valor={c.R.bsc[m]!.total} plan={c.RP.bsc[m]!.total} />
          <Delta etiqueta="Avance del plan" valor={c.R.avancePlan[m]!} plan={c.RP.avancePlan[m]!} unidad=" %" />
          <Delta etiqueta="Ejecutado US$" valor={c.R.presupuesto[m]!.ejecutado} plan={c.RP.presupuesto[m]!.ejecutado} />
        </div>
        <div className="simp-row">
          <button className="btn" onClick={c.reiniciarAjustes} disabled={!c.simulando}>
            Volver al escenario elegido
          </button>
          {puede('plan:editar') ? (
            <>
              <button
                className="btn pri"
                onClick={() => {
                  setNombre(guardado ? `${guardado.nombre} (ajustado)` : '');
                  setGuardar(true);
                }}
              >
                Guardar como escenario
              </button>
              {guardado && c.simulando && (
                <button
                  className="btn"
                  onClick={() => editar('PATCH', `/escenarios/${guardado.id}`, cuerpo, { ok: `Se actualizó «${guardado.nombre}»` }).then(c.reiniciarAjustes, () => {})}
                >
                  Actualizar «{guardado.nombre}»
                </button>
              )}
              {guardado && (
                <button
                  className="btn ghost"
                  onClick={() =>
                    window.confirm(`¿Eliminar el escenario «${guardado.nombre}»?`) &&
                    editar('DELETE', `/escenarios/${guardado.id}`, undefined, { ok: 'Escenario eliminado' }).then(() => c.elegirEscenario('plan'), () => {})
                  }
                >
                  Eliminar escenario
                </button>
              )}
            </>
          ) : (
            <span className="mut sm">Puede simular libremente. Guardar escenarios es tarea del gerente o del CIO.</span>
          )}
        </div>
      </div>
      <Dialogo abierto={guardar} alCerrar={() => setGuardar(false)} titulo="Guardar escenario" descripcion="Queda disponible para todo el equipo en la lista de escenarios guardados.">
        <form
          onSubmit={envio.enviar(
            async () => {
              const r = await editar<{ escenario: { id: string } }>('POST', '/escenarios', { nombre, ...cuerpo }, { ok: `Se guardó el escenario «${nombre}»` });
              c.elegirEscenario(r.escenario.id);
            },
            () => setGuardar(false),
          )}
        >
          <Campo etiqueta="Nombre" error={envio.error?.delCampo('nombre')}>
            <input className="inp" value={nombre} onChange={(x) => setNombre(x.target.value)} required maxLength={120} autoFocus placeholder="Por ejemplo: Sin CRM y con retraso" />
          </Campo>
          <p className="sm mut">
            Ritmo {e.ritmo} %, retraso {e.retraso} meses, efectividad {e.efectividad} %, sobrecosto {e.sobrecosto} %. La exigencia de las metas no se guarda con el escenario: es un parámetro del tablero.
          </p>
          <ErrorFormulario error={envio.error} campos={['nombre']} />
          <Pie enviando={envio.enviando} texto="Guardar escenario" alCancelar={() => setGuardar(false)} />
        </form>
      </Dialogo>
    </div>
  );
}
