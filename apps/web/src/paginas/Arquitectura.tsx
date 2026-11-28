/**
 * Arquitectura unificada de Gobierno de TI, Datos e IA en cuatro capas + motor PETI.
 */
import { useEstadoSgia } from '../api/sgia';
import { Cargando, Encabezado, Pill, Tarjeta } from '../componentes/ui';
import { useIr } from './comun';

export function Arquitectura() {
  const q = useEstadoSgia();
  const ir = useIr();

  if (q.isPending) return <Cargando texto="Cargando mapa arquitectónico…" />;
  if (q.error) return <p className="err">{q.error.message}</p>;

  const pendientes = q.data.decisiones.filter((d) => d.estado === 'pendiente').length;

  return (
    <>
      <Encabezado titulo="Arquitectura de referencia unificada (TI · Datos · IA)">
        Modelo operativo en cuatro capas implantado en TECNIFICATE S.A.S., conectando el motor estratégico PETI/BSC a 36 meses, el Evaluador OCDE y la operación SGIA en tiempo real.
      </Encabezado>

      <div className="grid">
        <Tarjeta
          ancho={12}
          titulo="1. Capa de gobierno estratégico y decisiones ejecutivas"
          pista="Supervisión directiva Evaluar–Dirigir–Monitorear bajo ISO/IEC 38500:2024 e ISO/IEC 42001."
          acciones={<Pill tono="acc">Comité CIO · Gerencia · Analistas</Pill>}
        >
          <div className="arch-cols">
            <div className="arch-box">
              <strong>Modelo operativo y autorizaciones</strong>
              <p>Segregación RBAC con {pendientes} decisiones pendientes trazadas por el comité.</p>
              <code>POST /api/v1/sgia/decisiones/:codigo/aprobar</code>
              <button className="btn sm" onClick={() => ir('datos-sgia')}>
                Abrir decisiones
              </button>
            </div>
            <div className="arch-box">
              <strong>Inventario centralizado de IA</strong>
              <p>{q.data.sistemas.length} sistemas productivos y piloto clasificados según EU AI Act.</p>
              <code>GET /api/v1/sgia/estado</code>
              <button className="btn sm" onClick={() => ir('sistemas-ia')}>
                Ver sistemas IA
              </button>
            </div>
            <div className="arch-box">
              <strong>Evaluador diagnóstico OCDE · USC</strong>
              <p>30 preguntas ponderadas por sector y escenario AS-IS / TO-BE persistidas en SQL.</p>
              <code>PUT /api/v1/sgia/evaluador</code>
              <button className="btn sm" onClick={() => ir('evaluador-ia')}>
                Abrir evaluador
              </button>
            </div>
            <div className="arch-box">
              <strong>Gobierno de datos (Ley 1581)</strong>
              <p>{q.data.conjuntosDatos.length} conjuntos de fuentes con anonimización previa en n8n y auditoría PII.</p>
              <code>POST /api/v1/sgia/datos/escanear</code>
              <button className="btn sm" onClick={() => ir('datos-sgia')}>
                Ver catálogo PII
              </button>
            </div>
          </div>
        </Tarjeta>

        <Tarjeta ancho={12} titulo="2. Capa semántica, persistencia PostgreSQL y trazabilidad" pista="Modelado relacional en esquemas separados (public para PETI/BSC y sgia para Datos e IA) con bitácora SHA-256.">
          <div className="arch-cols">
            <div className="arch-box">
              <strong>Ciclo de vida ISO/IEC 5338</strong>
              <p>Trazabilidad de las 7 fases del ciclo de vida desde concepción hasta retiro o respaldo.</p>
              <code>sgia.sistema · indice_ciclo</code>
            </div>
            <div className="arch-box">
              <strong>Explicabilidad SHAP e integridad</strong>
              <p>Contribución porcentual de variables y cadena criptográfica verificable ({q.data.bitacora.length} registros).</p>
              <code>GET /api/v1/sgia/bitacora/verificar</code>
              <button className="btn sm" onClick={() => ir('historial')}>
                Ir a bitácora
              </button>
            </div>
            <div className="arch-box">
              <strong>Riesgos NIST AI RMF 5×5</strong>
              <p>Exposición inherente vs residual en funciones GOVERN, MAP, MEASURE y MANAGE.</p>
              <code>sgia.riesgo_ia</code>
              <button className="btn sm" onClick={() => ir('riesgos')}>
                Ver riesgos
              </button>
            </div>
            <div className="arch-box">
              <strong>Motor estratégico PETI · 36 meses</strong>
              <p>Simulación determinista en cliente y servidor compartiendo el paquete @tecnificate/engine.</p>
              <code>GET /api/v1/tableros/:id/corte</code>
              <button className="btn sm" onClick={() => ir('resumen')}>
                Ver resumen PETI
              </button>
            </div>
          </div>
        </Tarjeta>

        <Tarjeta ancho={12} titulo="3. Capa de integraciones en tiempo real y continuidad" pista="Server-Sent Events (SSE), CORS desacoplado Vercel/Render e interoperabilidad Excel/PDF." acciones={<Pill tono="ok">SSE Live Stream · REST JSON</Pill>}>
          <div className="arch-cols">
            <div className="arch-box">
              <strong>Autenticación y cookies seguras</strong>
              <p>Sesiones persistentes con hash SHA-256, cookie httpOnly en origen compartido y Bearer en Vercel.</p>
              <code>POST /api/v1/auth/sesion</code>
            </div>
            <div className="arch-box">
              <strong>Pasarela n8n y respaldo determinista</strong>
              <p>Conmutación instantánea de IA a agente humano bajo ISO/IEC 20000-1 ante contingencias.</p>
              <code>PATCH /api/v1/sgia/sistemas/:codigo/respaldo</code>
            </div>
            <div className="arch-box">
              <strong>Telemetría SSE continua (5 s)</strong>
              <p>Emisión reactiva de precisión, latencia, deriva PSI ≥ 0,25 y actualizaciones compartidas.</p>
              <code>GET /api/v1/sgia/eventos</code>
            </div>
            <div className="arch-box">
              <strong>Informes PDF y carga masiva Excel</strong>
              <p>Generación oficial por corte simulado e importación validada en transacción única.</p>
              <code>GET /api/v1/tableros/:id/informe.pdf</code>
              <button className="btn sm" onClick={() => ir('datos')}>
                Importar Excel
              </button>
            </div>
          </div>
        </Tarjeta>

        <Tarjeta ancho={12} titulo="4. Gestión operativa de MLOps, equidad y seguridad LLM" pista="Controles técnicos activos sobre ERP Apolo, Apolo Académico, CRM y AulaCloud.">
          <div className="arch-cols" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))' }}>
            <div className="arch-box">
              <strong>Versionado semántico</strong>
              <p>Control de versiones de modelos (SIA-01 v1.4.2, SIA-02 v0.9.0) y plan de contingencia.</p>
            </div>
            <div className="arch-box">
              <strong>Detección de deriva (PSI)</strong>
              <p>Alerta automática al superar 0,25 con creación de decisión de recalibración.</p>
            </div>
            <div className="arch-box">
              <strong>Equidad territorial Fairlearn</strong>
              <p>Brecha rural–urbana monitoreada bajo el límite máximo tolerable del 5,0 %.</p>
            </div>
            <div className="arch-box">
              <strong>Seguridad OWASP LLM</strong>
              <p>Sanitización contra inyección de prompts, análisis estático CI y cláusula de no entrenamiento.</p>
            </div>
          </div>
        </Tarjeta>
      </div>
    </>
  );
}
