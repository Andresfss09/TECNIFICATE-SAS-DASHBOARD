/** Usuarios y roles (solo el CIO): crear, cambiar el rol, desactivar y restablecer contraseñas. */
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, ErrorApi } from '../api/cliente';
import { useUsuarios } from '../api/consultas';
import type { Rol, Usuario, Yo } from '../api/tipos';
import { useAvisos } from '../componentes/Avisos';
import { Dialogo } from '../componentes/Dialogo';
import { Campo, ErrorFormulario, Pie, useEnvio } from '../componentes/Formulario';
import { Cargando, Pill, Tarjeta, Vacio } from '../componentes/ui';
import { useSesion } from '../sesion/Sesion';
import { fechaHora } from './comun';

const ROLES: [Rol, string, string][] = [
  ['cio', 'CIO', 'Gobierna: parámetros, pesos, metas de madurez y usuarios'],
  ['gerente', 'Gerente', 'Gestiona: plan de acción, metas, proyectos, riesgos y escenarios'],
  ['analista', 'Analista', 'Monitorea: mediciones, avances y evaluaciones'],
];

function ClaveTemporal({ quien, clave, alCerrar }: { quien: string; clave: string; alCerrar: () => void }) {
  const [copiada, setCopiada] = useState(false);
  return (
    <Dialogo abierto alCerrar={alCerrar} titulo="Contraseña temporal" descripcion={`Entréguela a ${quien} por un medio seguro. Solo se muestra esta vez; al entrar, el sistema le pedirá cambiarla.`}>
      <div className="okbox">
        <span className="clave" data-clave>
          {clave}
        </span>
      </div>
      <div className="dlg-pie">
        <button
          className="btn"
          onClick={() =>
            navigator.clipboard?.writeText(clave).then(
              () => setCopiada(true),
              () => setCopiada(false),
            )
          }
        >
          {copiada ? 'Copiada' : 'Copiar'}
        </button>
        <button className="btn pri" onClick={alCerrar}>
          Listo
        </button>
      </div>
    </Dialogo>
  );
}

function NuevoUsuario({ alCerrar, alCrear }: { alCerrar: () => void; alCrear: (u: Usuario, clave: string | null) => void }) {
  const [f, setF] = useState({ correo: '', nombre: '', rol: 'analista' as Rol });
  const envio = useEnvio();
  const err = (x: string) => envio.error?.delCampo(x);
  return (
    <Dialogo abierto alCerrar={alCerrar} titulo="Agregar usuario" descripcion="Se crea con una contraseña temporal generada al azar.">
      <form
        onSubmit={envio.enviar(async () => {
          const r = await api.post<{ usuario: Usuario; claveTemporal: string | null }>('/usuarios', f);
          alCrear(r.datos.usuario, r.datos.claveTemporal);
        })}
      >
        <div className="campos">
          <Campo etiqueta="Nombre" error={err('nombre')}>
            <input className="inp" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} required maxLength={120} autoFocus />
          </Campo>
          <Campo etiqueta="Correo" error={err('correo')}>
            <input className="inp" type="email" value={f.correo} onChange={(e) => setF({ ...f, correo: e.target.value })} required maxLength={254} />
          </Campo>
          <fieldset className="campo ancho sin-borde">
            <legend>Rol</legend>
            <div className="checks" style={{ gridTemplateColumns: '1fr', maxHeight: 'none' }}>
              {ROLES.map(([r, n, d]) => (
                <label key={r}>
                  <input type="radio" name="rol" checked={f.rol === r} onChange={() => setF({ ...f, rol: r })} />
                  <span>
                    <b>{n}</b> <span className="mut">{d}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <ErrorFormulario error={envio.error} campos={['nombre', 'correo']} />
        <Pie enviando={envio.enviando} texto="Agregar usuario" alCancelar={alCerrar} />
      </form>
    </Dialogo>
  );
}

export function Usuarios() {
  const { yo, puede, actualizar } = useSesion();
  const permitido = puede('usuarios:administrar');
  const q = useUsuarios(permitido);
  const qc = useQueryClient();
  const avisar = useAvisos();
  const [nuevo, setNuevo] = useState(false);
  const [clave, setClave] = useState<{ quien: string; clave: string } | null>(null);

  if (!permitido) return <Vacio>Solo el CIO administra los usuarios y sus roles.</Vacio>;
  if (q.isPending) return <Cargando />;
  if (q.error) return <p className="err">{q.error.message}</p>;

  const recargar = async () => {
    await qc.invalidateQueries({ queryKey: ['usuarios'] });
    const r = await api.get<Yo>('/auth/yo').catch(() => null);
    if (r) actualizar(r);
  };
  const cambiar = async (u: Usuario, cambio: Partial<Pick<Usuario, 'rol' | 'activo'>>, ok: string) => {
    try {
      await api.patch(`/usuarios/${u.id}`, cambio);
      avisar(ok);
    } catch (e) {
      avisar(e instanceof ErrorApi ? e.message : String(e), 'error');
    }
    await recargar();
  };
  const restablecer = async (u: Usuario) => {
    if (!window.confirm(`¿Restablecer la contraseña de ${u.nombre}? Se cerrarán sus sesiones abiertas.`)) return;
    try {
      const r = await api.post<{ claveTemporal: string | null }>(`/usuarios/${u.id}/clave`);
      if (r.datos.claveTemporal) setClave({ quien: u.nombre, clave: r.datos.claveTemporal });
    } catch (e) {
      avisar(e instanceof ErrorApi ? e.message : String(e), 'error');
    }
    await recargar();
  };

  return (
    <div className="grid">
      <Tarjeta
        ancho={12}
        titulo={`${q.data.length} usuarios`}
        pista="Los usuarios no se borran: se desactivan, para que el historial siga diciendo quién hizo cada cambio. Siempre debe quedar un CIO activo."
        acciones={
          <button className="btn pri sm" onClick={() => setNuevo(true)}>
            Agregar usuario
          </button>
        }
      >
        <div className="scroll-x">
          <table className="t">
            <thead>
              <tr>
                <th>Persona</th>
                <th>Rol</th>
                <th>Estado</th>
                <th className="hs">Último acceso</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {q.data.map((u) => (
                <tr key={u.id}>
                  <td>
                    <span className="kobj">
                      {u.nombre} {u.id === yo?.usuario.id && <span className="mut xs">(usted)</span>}
                    </span>
                    <span className="kind">{u.correo}</span>
                  </td>
                  <td>
                    <select className="inp" style={{ width: 'auto' }} aria-label={`Rol de ${u.nombre}`} value={u.rol} disabled={!u.activo} onChange={(e) => void cambiar(u, { rol: e.target.value as Rol }, `${u.nombre} ahora es ${ROLES.find((r) => r[0] === e.target.value)![1]}`)}>
                      {ROLES.map(([r, n]) => (
                        <option key={r} value={r}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    {!u.activo ? <Pill tono="nd">Desactivado</Pill> : u.bloqueadoHasta && new Date(u.bloqueadoHasta) > new Date() ? <Pill tono="crit">Bloqueado</Pill> : u.debeCambiarClave ? <Pill tono="mod">Clave temporal</Pill> : <Pill tono="ok">Activo</Pill>}
                  </td>
                  <td className="hs xs mut">{u.ultimoAcceso ? fechaHora(u.ultimoAcceso) : 'Nunca'}</td>
                  <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                    {u.activo && (
                      <button className="btn sm" onClick={() => void restablecer(u)}>
                        Restablecer contraseña
                      </button>
                    )}{' '}
                    <button className="btn sm ghost" onClick={() => void cambiar(u, { activo: !u.activo }, u.activo ? `${u.nombre} quedó desactivado y se cerraron sus sesiones` : `${u.nombre} quedó activo de nuevo`)}>
                      {u.activo ? 'Desactivar' : 'Reactivar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Tarjeta>
      {nuevo && (
        <NuevoUsuario
          alCerrar={() => setNuevo(false)}
          alCrear={(u, c) => {
            setNuevo(false);
            void recargar();
            avisar(`Se creó el usuario ${u.nombre}`);
            if (c) setClave({ quien: u.nombre, clave: c });
          }}
        />
      )}
      {clave && <ClaveTemporal quien={clave.quien} clave={clave.clave} alCerrar={() => setClave(null)} />}
    </div>
  );
}
