/** Iniciar sesión en diseño corporativo asimétrico con respaldo por roles RBAC. */
import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useSalud } from '../api/consultas';
import { ErrorFormulario, useEnvio } from '../componentes/Formulario';
import { LogoTecnificate } from '../marco/Marco';
import { useSesion } from '../sesion/Sesion';

const DEMO = [
  { rol: 'cio', nombre: 'CIO', cargo: 'Gerencia General', correo: 'cio@tecnificate.demo', texto: 'Gobierno, metas, pesos y usuarios' },
  { rol: 'gerente', nombre: 'Gerente', cargo: 'Dirección de TI', correo: 'gerente@tecnificate.demo', texto: 'Plan, portafolio PETI y riesgos' },
  { rol: 'analista', nombre: 'Analista', cargo: 'Seguimiento KPI', correo: 'analista@tecnificate.demo', texto: 'Mediciones y avance operativo' },
] as const;
const CLAVE_DEMO = 'Tablero-Demo-2026';

export function Entrar() {
  const { yo, entrar, motivo } = useSesion();
  const salud = useSalud();
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [verClave, setVerClave] = useState(false);
  const envio = useEnvio();
  const navegar = useNavigate();
  const volver = (useLocation().state as { volver?: string } | null)?.volver ?? '/';

  if (yo) return <Navigate to={volver} replace />;
  const ir = (c: string, k: string) =>
    envio.enviar(async () => {
      await entrar(c, k);
      navegar(volver, { replace: true });
    });

  const dbLabel = salud.data ? `Servicio activo · API v${salud.data.version}` : 'Conectando con la API…';

  return (
    <div className="login-shell">
      <section className="login-brief" aria-label="Información institucional de TECNIFICATE S.A.S.">
        <div className="login-org">
          <LogoTecnificate tamano="lg" tema="dark" subtitulo="Technology for all · NIT 901.345.782-4" />
        </div>

        <div className="login-hero">
          <span className="login-eyebrow">GOBIERNO DE TI · BALANCED SCORECARD &amp; PETI</span>
          <h2>Tablero Estratégico de Gobierno de TI para el CIO</h2>
          <p>
            Supervisión integral de madurez digital, indicadores BSC, portafolio de proyectos PETI y gestión de riesgos
            sobre un horizonte dinámico de 36 meses conectado en vivo a PostgreSQL.
          </p>

          <div className="login-specs">
            <div className="login-spec">
              <strong>Balanced Scorecard (BSC)</strong>
              <span>14 indicadores en Finanzas, Clientes, Procesos Internos y Aprendizaje.</span>
            </div>
            <div className="login-spec">
              <strong>Madurez Digital · ISO 38500</strong>
              <span>17 criterios evaluados, principio rector y diagnóstico institucional sobre 400.</span>
            </div>
            <div className="login-spec">
              <strong>Simulador PETI a 36 meses</strong>
              <span>Escenarios Pesimista, Plan y Optimista con priorización Cassidy en tiempo real.</span>
            </div>
            <div className="login-spec">
              <strong>Trazabilidad e Informes PDF</strong>
              <span>Bitácora auditable, importación desde Excel y exportación PDF por corte.</span>
            </div>
          </div>
        </div>

        <div className="login-status-bar">
          <div className="login-status-item">
            <span className={`live-dot ${salud.data ? 'live' : 'reconnecting'}`} />
            <span>{salud.data ? `${dbLabel} · Motor SQL activo` : dbLabel}</span>
          </div>
          <span>ISO/IEC 38500 · COBIT 2019 · USC 2026B</span>
        </div>
      </section>

      <main className="login-form-col">
        <div className="login-panel">
          <div style={{ marginBottom: 16 }}>
            <LogoTecnificate tamano="sm" tema="light" subtitulo="Tablero de Gobierno de TI · CIO" />
          </div>

          <header className="login-panel-h">
            <h1>Iniciar sesión</h1>
            <p className="mut">Cada rol opera el mismo tablero con permisos diferenciados y trazabilidad completa.</p>
          </header>

          {motivo && <p className="banner">{motivo}</p>}

          <form onSubmit={ir(correo, clave)} noValidate>
            <div className="field">
              <label htmlFor="entrar-correo">Correo</label>
              <input
                id="entrar-correo"
                className="inp"
                type="email"
                name="correo"
                autoComplete="username"
                placeholder="nombre@tecnificate.com.co"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="field">
              <label htmlFor="entrar-clave">Contraseña</label>
              <div className="input-wrap">
                <input
                  id="entrar-clave"
                  className="inp"
                  type={verClave ? 'text' : 'password'}
                  name="clave"
                  autoComplete="current-password"
                  value={clave}
                  onChange={(e) => setClave(e.target.value)}
                  required
                />
                <button type="button" className="input-toggle" onClick={() => setVerClave((v) => !v)}>
                  {verClave ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
            </div>

            <ErrorFormulario error={envio.error} campos={['correo', 'clave']} />

            <button className="btn pri login-submit" type="submit" disabled={envio.enviando || !correo || !clave}>
              {envio.enviando ? 'Entrando…' : 'Entrar'}
            </button>
          </form>

          {salud.data?.demo && (
            <div className="demo">
              <div className="role-dir-h">
                <span>Acceso rápido por rol</span>
                <span className="role-pass-pill">
                  Clave: <code>{CLAVE_DEMO}</code>
                </span>
              </div>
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

          {salud.error && (
            <p className="err" role="alert" style={{ marginTop: 14 }}>
              No hay conexión con la API. Revise que esté encendida.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
