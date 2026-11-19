/** Mi cuenta: rol, permisos y cambio de contraseña (obligatorio con una contraseña temporal). */
import { useState } from 'react';
import { api } from '../api/cliente';
import type { Yo } from '../api/tipos';
import { useAvisos } from '../componentes/Avisos';
import { Campo, ErrorFormulario, useEnvio } from '../componentes/Formulario';
import { Tarjeta } from '../componentes/ui';
import { Marca } from '../marco/Marco';
import { useSesion } from '../sesion/Sesion';

const DESCRIPCION_PERMISO: Record<string, string> = {
  'tablero:leer': 'Ver tableros, cálculos, alertas y simulaciones',
  'seguimiento:registrar': 'Registrar mediciones, avances reales, niveles observados y evaluaciones',
  'historial:leer': 'Ver el historial de cambios',
  'plan:editar': 'Cambiar el plan de acción, metas, proyectos, riesgos y escenarios',
  'tablero:crear': 'Crear, copiar e importar tableros',
  'gobierno:editar': 'Cambiar parámetros, pesos y metas de madurez',
  'tablero:eliminar': 'Eliminar tableros',
  'seguridad:leer': 'Ver los eventos de seguridad',
  'usuarios:administrar': 'Administrar usuarios y roles',
};
const ROL = { cio: 'Gobierna: evalúa y dirige la TI.', gerente: 'Gestiona el plan que el CIO dirige.', analista: 'Monitorea: registra lo que pasa.' };

function FormularioClave({ alTerminar }: { alTerminar?: () => void }) {
  const { actualizar, yo } = useSesion();
  const avisar = useAvisos();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const envio = useEnvio();
  const distintas = repetida !== '' && nueva !== repetida;
  return (
    <form
      className="campos"
      style={{ maxWidth: 520 }}
      onSubmit={envio.enviar(async () => {
        if (nueva !== repetida) return;
        const r = await api.put<Yo>('/auth/clave', { claveActual: actual, claveNueva: nueva });
        actualizar(r.datos);
        avisar('Contraseña cambiada. Se cerraron sus otras sesiones.');
        setActual('');
        setNueva('');
        setRepetida('');
        alTerminar?.();
      })}
    >
      <input type="email" autoComplete="username" value={yo?.usuario.correo ?? ''} readOnly hidden />
      <Campo etiqueta="Contraseña actual" ancho error={envio.error?.delCampo('claveActual')}>
        <input className="inp" type="password" autoComplete="current-password" value={actual} onChange={(e) => setActual(e.target.value)} required />
      </Campo>
      <Campo etiqueta="Contraseña nueva" ayuda="Al menos 10 caracteres, con letras y números, sin su correo." error={envio.error?.delCampo('claveNueva')}>
        <input className="inp" type="password" autoComplete="new-password" value={nueva} onChange={(e) => setNueva(e.target.value)} required />
      </Campo>
      <Campo etiqueta="Repita la nueva" error={distintas ? 'No coincide con la nueva.' : undefined}>
        <input className="inp" type="password" autoComplete="new-password" value={repetida} onChange={(e) => setRepetida(e.target.value)} required />
      </Campo>
      <div className="ancho">
        <ErrorFormulario error={envio.error} campos={['claveActual', 'claveNueva']} />
        <button className="btn pri" type="submit" disabled={envio.enviando || distintas || !actual || !nueva}>
          {envio.enviando ? 'Cambiando…' : 'Cambiar contraseña'}
        </button>
      </div>
    </form>
  );
}

/** Pantalla obligatoria cuando el CIO asignó una contraseña temporal. */
export function CambiarClave({ forzado }: { forzado?: boolean }) {
  const { yo, salir } = useSesion();
  return (
    <main className="entrada">
      <div className="entrada-in" style={{ width: 'min(560px,100%)' }}>
        <Marca />
        <h1>Cambie su contraseña</h1>
        <p className="mut">
          {forzado ? `Hola, ${yo?.usuario.nombre}. Entró con una contraseña temporal: elija una propia para continuar.` : ''}
        </p>
        <FormularioClave />
        <p className="sm" style={{ marginTop: 16 }}>
          <button className="lnk" onClick={() => void salir()}>
            Cerrar sesión
          </button>
        </p>
      </div>
    </main>
  );
}

export function Cuenta() {
  const { yo } = useSesion();
  if (!yo) return null;
  const u = yo.usuario;
  return (
    <div className="grid">
      <Tarjeta titulo={u.nombre} pista={u.correo} ancho={5}>
        <p>
          <span className={`rol ${u.rol}`}>{u.rolNombre}</span> <span className="mut sm">{ROL[u.rol]}</span>
        </p>
        <h4 style={{ margin: '14px 0 6px', fontSize: 14 }}>Lo que su rol le permite</h4>
        <ul className="list">
          {yo.permisos.map((p) => (
            <li key={p}>
              <span>{DESCRIPCION_PERMISO[p] ?? p}</span>
              <code className="xs mut">{p}</code>
            </li>
          ))}
        </ul>
      </Tarjeta>
      <Tarjeta titulo="Cambiar la contraseña" pista="Las demás sesiones abiertas con su usuario se cierran al cambiarla." ancho={7}>
        <FormularioClave />
      </Tarjeta>
    </div>
  );
}
