/** Iniciar sesión. Con los usuarios de demostración creados, ofrece entrar con un clic por rol. */
import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useSalud } from '../api/consultas';
import { ErrorFormulario, Campo, useEnvio } from '../componentes/Formulario';
import { Marca } from '../marco/Marco';
import { useSesion } from '../sesion/Sesion';

const DEMO = [
  { rol: 'cio', nombre: 'CIO', correo: 'cio@tecnificate.demo', texto: 'Gobierna: metas, pesos, usuarios' },
  { rol: 'gerente', nombre: 'Gerente', correo: 'gerente@tecnificate.demo', texto: 'Gestiona: plan, portafolio, riesgos' },
  { rol: 'analista', nombre: 'Analista', correo: 'analista@tecnificate.demo', texto: 'Monitorea: mediciones y avances' },
] as const;
const CLAVE_DEMO = 'Tablero-Demo-2026';

export function Entrar() {
  const { yo, entrar, motivo } = useSesion();
  const salud = useSalud();
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const envio = useEnvio();
  const navegar = useNavigate();
  const volver = (useLocation().state as { volver?: string } | null)?.volver ?? '/';

  if (yo) return <Navigate to={volver} replace />;
  const ir = (c: string, k: string) => envio.enviar(async () => {
    await entrar(c, k);
    navegar(volver, { replace: true });
  });

  return (
    <main className="entrada">
      <div className="entrada-in">
        <Marca />
        <h1>Iniciar sesión</h1>
        <p className="mut">Cada rol ve el mismo tablero y puede cambiar lo que le corresponde. Todo cambio queda en el historial con su nombre.</p>
        {motivo && <p className="banner">{motivo}</p>}
        <form onSubmit={ir(correo, clave)} noValidate>
          <Campo etiqueta="Correo">
            <input className="inp" type="email" name="correo" autoComplete="username" value={correo} onChange={(e) => setCorreo(e.target.value)} required autoFocus />
          </Campo>
          <Campo etiqueta="Contraseña">
            <input className="inp" type="password" name="clave" autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} required />
          </Campo>
          <ErrorFormulario error={envio.error} campos={['correo', 'clave']} />
          <button className="btn pri" type="submit" disabled={envio.enviando || !correo || !clave}>
            {envio.enviando ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
        {salud.data?.demo && (
          <div className="demo">
            <p>Modo de demostración: entre con un rol para presentar el proyecto.</p>
            <div className="demo-roles">
              {DEMO.map((d) => (
                <button key={d.rol} type="button" disabled={envio.enviando} onClick={() => ir(d.correo, CLAVE_DEMO)()}>
                  <span className={`rol ${d.rol}`}>{d.nombre}</span>
                  <b>{d.correo}</b>
                  <small>{d.texto}</small>
                </button>
              ))}
            </div>
          </div>
        )}
        {salud.error && <p className="err" role="alert">No hay conexión con la API. Revise que esté encendida.</p>}
      </div>
    </main>
  );
}
