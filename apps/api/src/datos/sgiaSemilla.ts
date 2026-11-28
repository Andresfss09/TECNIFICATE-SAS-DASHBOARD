/**
 * Datos semilla y catálogo normativo unificado de SGIA (Sistemas de IA, Equidad,
 * Riesgos NIST, Datos PII) y el Evaluador de Gobernanza de IA (OCDE · USC · CONPES 4144).
 */

export interface SemillaSistemaIa {
  codigo: string;
  nombre: string;
  producto: string;
  proposito: string;
  clasificacionEu: string;
  articuloEu: string;
  version: string;
  stack: string;
  etapaCiclo: string;
  indiceCiclo: number;
  supervision: string;
  propietario: string;
  estadoBase: 'operativo' | 'piloto';
}

export const SISTEMAS_IA_INICIALES: SemillaSistemaIa[] = [
  {
    codigo: 'SIA-01',
    nombre: 'Chatbot de atención al cliente',
    producto: 'CRM Open Source · Mesa de ayuda',
    proposito:
      'Responder consultas de primer nivel sobre ERP Apolo, Apolo Académico y Hosting, y escalar los casos complejos a un agente.',
    clasificacionEu: 'Riesgo limitado',
    articuloEu: 'Art. 50 · Transparencia',
    version: '1.4.2',
    stack: 'Proveedor SaaS por suscripción · n8n · CRM',
    etapaCiclo: 'Operación y monitoreo',
    indiceCiclo: 5,
    supervision: 'Escalamiento obligatorio a agente humano',
    propietario: 'Coordinación de soporte',
    estadoBase: 'operativo',
  },
  {
    codigo: 'SIA-02',
    nombre: 'Predictor de riesgo académico',
    producto: 'Apolo Académico v2.1 SaaS',
    proposito: 'Alertar a coordinadores sobre estudiantes con riesgo de reprobación o deserción.',
    clasificacionEu: 'Alto riesgo',
    articuloEu: 'Art. 6 · Anexo III (educación)',
    version: '0.9.0',
    stack: 'Python · XGBoost · SHAP',
    etapaCiclo: 'Verificación y validación',
    indiceCiclo: 3,
    supervision: 'Revisión docente obligatoria',
    propietario: 'Ingeniería de datos',
    estadoBase: 'piloto',
  },
  {
    codigo: 'SIA-03',
    nombre: 'Asistentes de código y pruebas',
    producto: 'ERP Modular Apolo · Apolo II Mobile',
    proposito: 'Apoyar la refactorización y la generación de pruebas unitarias con revisión por pares.',
    clasificacionEu: 'Riesgo mínimo',
    articuloEu: 'Sin obligaciones específicas',
    version: '2.1.0',
    stack: 'LLM de código · GitHub Actions · análisis estático',
    etapaCiclo: 'Despliegue',
    indiceCiclo: 4,
    supervision: 'Revisión por pares en pull request',
    propietario: 'Líder de arquitectura',
    estadoBase: 'operativo',
  },
  {
    codigo: 'SIA-04',
    nombre: 'Buscador semántico de documentación',
    producto: 'AulaCloud & Wiki · GitBook',
    proposito: 'Responder consultas internas del equipo citando el documento fuente.',
    clasificacionEu: 'Riesgo mínimo',
    articuloEu: 'Uso interno',
    version: '1.1.0',
    stack: 'Embeddings · índice vectorial',
    etapaCiclo: 'Operación y monitoreo',
    indiceCiclo: 5,
    supervision: 'Cita obligatoria de la fuente',
    propietario: 'Documentación',
    estadoBase: 'operativo',
  },
];

export const CONJUNTOS_DATOS_INICIALES = [
  ['DS-01', 'Conversaciones y tickets de soporte', 'CRM Open Source', 'Confidencial', 'media', 94.2, 'Anonimización en n8n', 'Coordinación de soporte', 'SIA-01 · sin entrenamiento del proveedor'],
  ['DS-02', 'Historial académico y asistencia', 'Apolo Académico v2.1', 'Sensible · menores de edad', 'alta', 91.5, 'Seudonimización y cifrado AES-256', 'Ingeniería de datos', 'SIA-02 · solo en VPS propio'],
  ['DS-03', 'Repositorio de código y esquemas', 'ERP Modular Apolo', 'Propiedad intelectual', 'media', 97.8, 'Datos sintéticos de prueba', 'Líder de arquitectura', 'SIA-03 · prohibido enviar credenciales'],
  ['DS-04', 'Manuales, actas y políticas', 'AulaCloud & Wiki', 'Uso interno', 'baja', 89.0, 'No aplica', 'Documentación', 'SIA-04 · reindexación trimestral'],
] as const;

export const RIESGOS_IA_INICIALES = [
  ['RSK-01', 'SIA-01', 'GOVERN', 'Uso de las conversaciones por el proveedor para entrenar su modelo', 4, 5, 'Cláusula contractual de no entrenamiento y retención controlada', 1, 4, 'Compras y legal', 'Mitigado', '100 % proveedores auditados'],
  ['RSK-02', 'SIA-01', 'MANAGE', 'Captura de datos personales en el chat (Ley 1581 de 2012)', 4, 5, 'Aviso de privacidad y anonimización previa en n8n', 1, 5, 'Seguridad', 'Mitigado', 'Cero fugas PII sin enmascarar'],
  ['RSK-03', 'SIA-01', 'MAP', 'Respuestas basadas en manuales desactualizados de ERP Apolo', 4, 4, 'Curaduría documental y escalamiento humano', 1, 3, 'Documentación', 'En seguimiento', 'Vigencia documental < 90 días'],
  ['RSK-04', 'SIA-01', 'MEASURE', 'Inyección de instrucciones a través del chat', 3, 4, 'Filtros de entrada, validación de esquema y pruebas adversariales', 1, 3, 'QA y seguridad', 'En seguimiento', 'Precisión de triaje ≥ 92 %'],
  ['RSK-05', 'SIA-02', 'MEASURE', 'Sesgo contra sedes rurales por conectividad intermitente', 4, 5, 'Auditoría con Fairlearn y revisión docente obligatoria', 2, 2, 'Ingeniería de datos', 'En validación', 'Disparidad urbano–rural < 5 %'],
  ['RSK-06', 'SIA-03', 'MANAGE', 'Vulnerabilidades en código generado con asistentes', 4, 4, 'Revisión por pares, análisis estático y cobertura mínima del 75 %', 2, 2, 'Arquitectura', 'Mitigado', 'Defectos por release ≤ 3'],
] as const;

export const EQUIDAD_INICIAL = [
  ['SIA-01', 'Paridad en resolución en primer contacto', 'Sedes rurales', 'Pymes urbanas', 13.5, 2.9],
  ['SIA-01', 'Diferencia en precisión de intenciones (TPR)', 'Sedes rurales', 'Pymes urbanas', 11.8, 2.5],
  ['SIA-01', 'Diferencia en escalamiento fallido (FNR)', 'Sedes rurales', 'Pymes urbanas', 10.6, 2.2],
  ['SIA-02', 'Paridad demográfica de alertas', 'Sedes rurales', 'Sedes urbanas', 14.8, 3.1],
  ['SIA-02', 'Igualdad de oportunidades (TPR)', 'Sedes rurales', 'Sedes urbanas', 12.4, 2.8],
  ['SIA-02', 'Diferencia en falsos negativos (FNR)', 'Sedes rurales', 'Sedes urbanas', 11.2, 2.4],
] as const;

export const CUMPLIMIENTO_INICIAL = [
  ['EU AI Act · Art. 50', 'Aviso de interacción con IA desde el primer mensaje', 'SIA-01', 'Cumple', 'Saludo inicial y acceso permanente a un agente'],
  ['EU AI Act · Art. 6 y Anexo III', 'Gestión de riesgos, datos y supervisión para alto riesgo', 'SIA-02', 'En progreso', 'Evaluación de impacto en revisión'],
  ['Ley 1581 de 2012', 'Autorización, finalidad y anonimización de datos personales', 'Todos', 'Cumple', 'Política de tratamiento y filtro en n8n'],
  ['CONPES 4144', 'Ética, equidad territorial y adopción en mipymes', 'Todos', 'Cumple', 'Política de IA y métricas de equidad'],
  ['ISO/IEC 42001:2023', 'Sistema de gestión de IA (cláusulas 4 a 10)', 'Todos', 'En progreso', '48 % de conformidad · meta 86 %'],
  ['ISO/IEC 23894', 'Gestión de riesgos de IA', 'Todos', 'En progreso', 'Registro de riesgos y plan de tratamiento'],
  ['ISO/IEC 27001 · OWASP LLM', 'Control de acceso y defensa contra inyección de instrucciones', 'SIA-01', 'En progreso', 'Pruebas adversariales trimestrales'],
  ['ISO/IEC 20000-1', 'Gestión de incidentes y continuidad del servicio', 'Todos', 'Cumple', 'Procedimiento de respaldo determinista'],
] as const;

export const SHAP_INICIAL = [
  ['SIA-01', 'Coincidencia semántica con la base de conocimiento', 0.41],
  ['SIA-01', 'Módulo de origen del ticket', 0.24],
  ['SIA-01', 'Escalamientos previos del cliente', 0.16],
  ['SIA-01', 'Urgencia detectada en el mensaje', 0.12],
  ['SIA-01', 'Horario de ingreso de la consulta', 0.07],
  ['SIA-02', 'Variación de asistencia en 30 días', 0.36],
  ['SIA-02', 'Promedio en asignaturas núcleo', 0.29],
  ['SIA-02', 'Ajuste por conectividad de la sede', 0.15],
  ['SIA-02', 'Entregas incumplidas en plataforma', 0.12],
  ['SIA-02', 'Alertas previas de orientación', 0.08],
] as const;

export const DECISIONES_INICIALES = [
  ['DEC-001', 'SIA-01', 'Escalar automáticamente al agente tras dos respuestas de baja confianza', 'Reduce la frustración del cliente y protege la retención (deserción actual 13 %).', 'ITIL v4 · Gestión de incidentes', 'Alta', null, 'aprobada', 'Gerencia General (CIO)'],
  ['DEC-002', 'SIA-01', 'Activar el aviso de privacidad en el canal del chatbot', 'Obligación de la Ley 1581 de 2012 y del Art. 50 del EU AI Act.', 'Ley 1581 · EU AI Act Art. 50', 'Alta', null, 'aprobada', 'Gerencia General (CIO)'],
  ['DEC-003', 'SIA-02', 'Aprobar la evaluación de impacto algorítmico antes del piloto en sedes rurales', 'Requisito para sistemas de alto riesgo y tratamiento de datos de menores.', 'EU AI Act Art. 6 · Ley 1581', 'Alta', null, 'pendiente', null],
  ['DEC-004', 'SIA-03', 'Bloquear la integración a producción si el análisis estático o la cobertura fallan', 'Ataca los defectos por release (6 actuales, meta 3).', 'ITIL v4 · Habilitación de cambios', 'Media', null, 'pendiente', null],
  ['DEC-005', 'SIA-01', 'Renovar con el proveedor la cláusula de no entrenamiento con datos de clientes', 'Control contractual del SGIA sobre terceros.', 'ISO/IEC 42001 · Cláusula 8', 'Alta', null, 'pendiente', null],
  ['DEC-006', 'SIA-04', 'Programar la reindexación trimestral tras el release de ERP Apolo 4.2', 'Evita respuestas internas basadas en documentación obsoleta.', 'ISO/IEC 5338 · Operación', 'Baja', null, 'pendiente', null],
] as const;

export const BITACORA_INICIAL = [
  ['Gerencia General (CIO)', 'Gobierno de IA', 'Política publicada', 'Se publicó la política de IA y ciencia de datos para los 10 colaboradores.'],
  ['Sistema', 'Datos personales', 'Verificación PII', 'El filtro de anonimización revisó 1.240 interacciones del CRM sin hallazgos.'],
  ['Ingeniería de datos', 'Equidad', 'Auditoría Fairlearn', 'La disparidad rural–urbana del chatbot bajó a 2,9 % (umbral 5 %).'],
  ['Sistema', 'Plataforma', 'Inicio de servicio', 'Consola estratégica unificada inicializada con datos de referencia de TECNIFICATE S.A.S.'],
] as const;

export const CONSOLIDADO_INSTRUMENTOS = [
  { key: 'eis', framework: 'Gobierno corporativo de TI', instrument: 'Autoevaluación EIS · ISO/IEC 38500:2024', baseline: 38.71, current: 56.45, target: 80.65 },
  { key: 'bsc', framework: 'Estrategia de TI', instrument: 'Balanced Scorecard de TI', baseline: 38.25, current: 58.5, target: 82.5 },
  { key: 'aige', framework: 'Gobernanza de IA', instrument: 'AI Governance Evaluator (OCDE · USC)', baseline: 27.31, current: 52.0, target: 82.71 },
  { key: 'readia', framework: 'Preparación TI hacia IA', instrument: 'Readia · Diagnóstico TI → IA', baseline: 34.0, current: 55.0, target: 82.0 },
  { key: 'oxford', framework: 'IA confiable', instrument: 'Oxford Insights · Trustworthy AI', baseline: 33.09, current: 54.8, target: 81.21 },
  { key: 'iso42001', framework: 'Sistema de gestión de IA', instrument: 'ISO/IEC 42001:2023 · Cláusulas 4 a 10', baseline: 29.1, current: 48.0, target: 86.0 },
] as const;

export interface PreguntaEvaluador {
  id: number;
  cat_key: 'NIS2_AI_Act' | 'ISO_27090_27091' | 'ISO_42001_42005' | 'ISO_23894' | 'CONPES_4144';
  cat_label: string;
  framework: string;
  iso_cross: string;
  text: string;
  options: readonly [string, string, string, string];
  asis_idx: 0 | 1 | 2 | 3;
  tobe_idx: 0 | 1 | 2 | 3;
  evidencia_tecnificate: string;
  meta_tobe: string;
}

export const PREGUNTAS_EVALUADOR: PreguntaEvaluador[] = [
  { id: 1, cat_key: 'NIS2_AI_Act', cat_label: 'Regulación UE (NIS2/AI Act)', framework: 'Marco: NIS2 / AI Act – Regulación y cumplimiento', iso_cross: 'EU AI Act Art. 6 / ISO/IEC 42001 Cl. 6.1.2 / ISO/IEC 42005', text: '¿La empresa identifica y clasifica los sistemas de IA de alto riesgo según su impacto en usuarios o procesos críticos?', options: ['a) No se realiza', 'b) En proceso de definirlo', 'c) Se realiza parcialmente', 'd) Se tiene un registro actualizado y aprobado'], asis_idx: 1, tobe_idx: 3, evidencia_tecnificate: 'Se identificó que el módulo experimental de predicción de deserción escolar en Apolo Académico v2.1 SaaS procesa datos de menores de edad (clasificado como Alto Riesgo bajo EU AI Act Anexo III - Educación), pero aún no existe una matriz formal aprobada por gerencia.', meta_tobe: 'Matriz de clasificación de riesgo algorítmico aprobada en el Comité de Gobernanza para los 4 casos de uso de IA (Apolo Académico, CRM/Service Desk n8n, Asistentes de Código en ERP Apolo y Buscador RAG en AulaCloud).' },
  { id: 2, cat_key: 'NIS2_AI_Act', cat_label: 'Regulación UE (NIS2/AI Act)', framework: 'Marco: NIS2 / AI Act – Regulación y cumplimiento', iso_cross: 'ISO/IEC 42001 Cl. 5.2 / ISO/IEC 38507 / Circular USC DGI 001', text: '¿Existe una política formal de cumplimiento regulatorio y ético en el uso de IA?', options: ['a) No existe', 'b) En elaboración', 'c) Aprobada pero no implementada completamente', 'd) Totalmente implementada y revisada anualmente'], asis_idx: 1, tobe_idx: 3, evidencia_tecnificate: 'Existe un borrador preliminar de lineamientos de uso de IA generativa redactado tras la actualización del PETI, pero los 5 desarrolladores aún emplean LLMs externos sin política sancionada.', meta_tobe: 'Política del Sistema de Gestión de IA (AIMS - ISO/IEC 42001 Cláusula 5.2) promulgada, firmada por los 10 colaboradores y articulada con la Ley 1581 de 2012 y CONPES 4144.' },
  { id: 3, cat_key: 'NIS2_AI_Act', cat_label: 'Regulación UE (NIS2/AI Act)', framework: 'Marco: NIS2 / AI Act – Regulación y cumplimiento', iso_cross: 'ISO/IEC 23894 Cl. 6.4 / NIST AI RMF MEASURE 2.6 & 2.11', text: '¿Se monitorean los algoritmos de IA para detectar sesgos o errores en las decisiones?', options: ['a) No se realiza', 'b) En pruebas piloto', 'c) En algunos modelos críticos', 'd) En todos los sistemas de IA con métricas definidas'], asis_idx: 1, tobe_idx: 2, evidencia_tecnificate: 'Solo se realizan pruebas piloto manuales sobre la precisión del agente clasificador de tickets en n8n (Google Gemini) y validaciones muestrales del predictor estudiantil.', meta_tobe: 'Monitoreo automatizado de deriva de datos (data drift), equidad demográfica (paridad entre colegios urbanos y rurales del Alto Magdalena) y tasa de alucinación en n8n.' },
  { id: 4, cat_key: 'NIS2_AI_Act', cat_label: 'Regulación UE (NIS2/AI Act)', framework: 'Marco: NIS2 / AI Act – Regulación y cumplimiento', iso_cross: 'ITIL v4 Incident Management / ISO/IEC 20000-1 Cl. 8.6.1 / NIS2 Art. 23', text: '¿La empresa tiene un protocolo para notificar incidentes relacionados con IA (fallos, ciberataques, errores de decisión)?', options: ['a) No existe', 'b) En desarrollo', 'c) Existe pero sin pruebas', 'd) Documentado, probado y vigente'], asis_idx: 1, tobe_idx: 3, evidencia_tecnificate: 'Se encuentra en desarrollo la extensión del flujo de gestión de incidentes en n8n (Webhook + Gmail SMTP + Google Sheets) para tipificar fallos algorítmicos y fugas de prompts.', meta_tobe: 'Protocolo formal de respuesta a incidentes de IA integrado a la Mesa de Servicios ITIL v4 e ISO/IEC 20000 con notificación en menos de 24 horas y simulacros semestrales.' },
  { id: 5, cat_key: 'NIS2_AI_Act', cat_label: 'Regulación UE (NIS2/AI Act)', framework: 'Marco: NIS2 / AI Act – Regulación y cumplimiento', iso_cross: 'ISO/IEC 38500:2024 / ISO/IEC 38507 / COBIT 2019 EDM01 & APO01', text: '¿Existen roles definidos para la supervisión ética y legal del uso de IA?', options: ['a) No definidos', 'b) En proceso de asignación', 'c) Asignados parcialmente', 'd) Formalmente designados y activos'], asis_idx: 2, tobe_idx: 3, evidencia_tecnificate: 'El Gerente General / CIO y el Líder de Arquitectura de Software asumen parcialmente la supervisión de los flujos de IA, aunque sin matriz RACI específica para riesgos éticos.', meta_tobe: 'Matriz RACI de Gobernanza de IA formalizada: Oficial de Cumplimiento y Ética de IA (CIO), Custodio de Datos y Modelos (Líder Técnico) y Revisores Humanos por producto.' },
  { id: 6, cat_key: 'NIS2_AI_Act', cat_label: 'Regulación UE (NIS2/AI Act)', framework: 'Marco: NIS2 / AI Act – Regulación y cumplimiento', iso_cross: 'ISO/IEC 42001 Anexo A.4.2 / ITIL v4 Service Configuration Management', text: '¿Se mantiene un inventario actualizado de sistemas, modelos y fuentes de datos utilizados en IA?', options: ['a) No', 'b) Parcialmente', 'c) Se actualiza anualmente', 'd) Se actualiza trimestralmente o en tiempo real'], asis_idx: 1, tobe_idx: 3, evidencia_tecnificate: 'Se tienen identificados los 4 componentes de IA (flujos n8n con Gemini, piloto predictivo Apolo Académico, asistentes de código y piloto RAG en AulaCloud), pero sin registro de versiones de datasets.', meta_tobe: 'Catálogo CMDB de Activos de IA (Model Cards y Data Cards) en AulaCloud & Wiki actualizado trimestralmente y vinculado al Dashboard CIO en producción.' },
  { id: 7, cat_key: 'NIS2_AI_Act', cat_label: 'Regulación UE (NIS2/AI Act)', framework: 'Marco: NIS2 / AI Act – Regulación y cumplimiento', iso_cross: 'ISO/IEC 42001 Anexo A.10 / ISO/IEC 20000-1 Cl. 8.3.4 / COBIT APO10', text: '¿Se exige a los proveedores de IA demostrar cumplimiento con requisitos regulatorios y de seguridad?', options: ['a) No se exige', 'b) Solo a algunos proveedores', 'c) Mediante cláusulas básicas', 'd) Evaluación formal y documentada de cumplimiento'], asis_idx: 1, tobe_idx: 2, evidencia_tecnificate: 'Se revisan únicamente las condiciones estándar de uso de API en Google AI Studio / Gemini y del proveedor de Hosting VPS, sin evaluación formal de cadena de suministro de IA.', meta_tobe: 'Acuerdos de Nivel de Servicio (SLA) y cláusulas de privacidad/no-entrenamiento verificadas bajo ISO/IEC 20000 e ISO/IEC 27001 para todos los proveedores cloud y APIs de IA.' },
  { id: 8, cat_key: 'ISO_27090_27091', cat_label: 'Ciberseguridad (ISO 27090/27091)', framework: 'Marco: ISO 27090 / 27091 – Ciberseguridad aplicada a IA', iso_cross: 'ISO/IEC 27001:2022 / ISO/IEC DIS 27090 / COBIT 2019 APO13 & DSS05', text: '¿Existe un plan de ciberseguridad específico que contemple los sistemas de IA?', options: ['a) No', 'b) En diseño', 'c) Aplicado parcialmente', 'd) Totalmente implementado'], asis_idx: 1, tobe_idx: 3, evidencia_tecnificate: 'El plan de seguridad de TI contempla firewalls y respaldos para el Hosting VPS y ERP Apolo, pero los controles contra prompt injection, envenenamiento de datos y extracción de modelos están apenas en diseño.', meta_tobe: 'Plan de Ciberseguridad de IA implementado bajo ISO/IEC 27001 e ISO/IEC 27090, integrando sanitización de prompts en n8n y protección de endpoints de inferencia.' },
  { id: 9, cat_key: 'NIS2_AI_Act', cat_label: 'Regulación UE (NIS2/AI Act)', framework: 'Marco: NIS2 / AI Act – Regulación y cumplimiento', iso_cross: 'ISO/IEC 38500:2024 (Evaluar-Dirigir-Monitorear) / ISO/IEC 42001 Cl. 9.3', text: '¿La dirección revisa y aprueba los riesgos regulatorios asociados a IA?', options: ['a) No', 'b) Esporádicamente', 'c) Anualmente', 'd) Trimestralmente o según cambios normativos'], asis_idx: 1, tobe_idx: 3, evidencia_tecnificate: 'La Gerencia General revisa los riesgos legales (Habeas Data escolar y tributario) de manera esporádica cuando se firman contratos con colegios o pymes en Girardot.', meta_tobe: 'Revisión trimestral por la Alta Dirección (ISO/IEC 42001 Cláusula 9.3 e ISO/IEC 38500:2024) apoyada en las métricas del Dashboard Estratégico.' },
  { id: 10, cat_key: 'ISO_27090_27091', cat_label: 'Ciberseguridad (ISO 27090/27091)', framework: 'Marco: ISO 27090 / 27091 – Ciberseguridad aplicada a IA', iso_cross: 'ISO/IEC 27091 / ISO/IEC 27701 / NIST AI RMF MANAGE 2.2', text: '¿Existe un plan de ciberseguridad específico que contemple los sistemas de IA? (Despliegue operativo y controles de privacidad)', options: ['a) No', 'b) En diseño', 'c) Aplicado parcialmente', 'd) Totalmente implementado'], asis_idx: 1, tobe_idx: 3, evidencia_tecnificate: 'Se están diseñando las reglas de enmascaramiento de datos personales (PII) antes de enviar contextos de tickets o registros académicos a APIs externas de LLMs.', meta_tobe: 'Despliegue completo de controles de privacidad y seguridad (ISO/IEC 27091) con pasarela de anonimización previa a cualquier llamada hacia modelos externos.' },
  { id: 11, cat_key: 'ISO_27090_27091', cat_label: 'Ciberseguridad (ISO 27090/27091)', framework: 'Marco: ISO 27090 / 27091 – Ciberseguridad aplicada a IA', iso_cross: 'ISO/IEC 27001 Anexo A.5.15 & A.8.31 / COBIT DSS05.04', text: '¿Se aplican controles de acceso diferenciados a los entornos de entrenamiento y despliegue de IA?', options: ['a) No', 'b) En implementación', 'c) En algunos sistemas', 'd) En todos los entornos de IA'], asis_idx: 2, tobe_idx: 3, evidencia_tecnificate: 'Existe segregación de accesos y autenticación 2FA en el VPS de producción y en la instancia de n8n, pero los entornos de desarrollo y experimentación de Apolo Académico comparten credenciales entre los 5 ingenieros.', meta_tobe: 'Control de acceso basado en roles (RBAC), mínimo privilegio y segregación estricta entre entornos Dev, Staging y Producción (ISO/IEC 27001 A.8.31) para todos los sistemas de IA.' },
  { id: 12, cat_key: 'ISO_27090_27091', cat_label: 'Ciberseguridad (ISO 27090/27091)', framework: 'Marco: ISO 27090 / 27091 – Ciberseguridad aplicada a IA', iso_cross: 'ISO/IEC 27001 Anexo A.8.24 / ISO/IEC 42001 Anexo A.7 (Datos para IA)', text: '¿Los datos de entrenamiento de IA están protegidos contra alteraciones o fugas de información?', options: ['a) No', 'b) Protección básica', 'c) Cifrado y control de acceso', 'd) Cifrado, monitoreo y auditoría documentada'], asis_idx: 1, tobe_idx: 3, evidencia_tecnificate: 'Las bases de datos de ERP Apolo y Apolo Académico cuentan con contraseñas y respaldos básicos, pero los datasets exportados en CSV para pruebas de modelos predictivos no están cifrados ni firmados con hash.', meta_tobe: 'Cifrado AES-256 en reposo y TLS 1.3 en tránsito, verificación de integridad mediante hashes SHA-256 en datasets de entrenamiento y bitácora de acceso auditable.' },
  { id: 13, cat_key: 'ISO_27090_27091', cat_label: 'Ciberseguridad (ISO 27090/27091)', framework: 'Marco: ISO 27090 / 27091 – Ciberseguridad aplicada a IA', iso_cross: 'ISO/IEC 27090 / ISO/IEC 27001 Anexo A.8.8 / NIST AI RMF MEASURE 2.7', text: '¿Se realizan auditorías o pruebas de vulnerabilidad a los sistemas de IA?', options: ['a) No', 'b) En planeación', 'c) Una vez al año', 'd) De forma continua con reportes técnicos'], asis_idx: 1, tobe_idx: 2, evidencia_tecnificate: 'Se encuentra en planeación la inclusión de pruebas de seguridad (SAST/DAST y pruebas de inyección de prompts) dentro del pipeline de integración continua de GitHub para reducir los 14 bugs por release.', meta_tobe: 'Auditorías semestrales/anuales de vulnerabilidad y Red Teaming sobre agentes LLM y modelos predictivos, integradas con SonarQube y OWASP Top 10 for LLM Applications.' },
  { id: 14, cat_key: 'ISO_27090_27091', cat_label: 'Ciberseguridad (ISO 27090/27091)', framework: 'Marco: ISO 27090 / 27091 – Ciberseguridad aplicada a IA', iso_cross: 'ITIL v4 Service Continuity / ISO/IEC 20000-1 Cl. 8.7.3 / ISO 27001 A.8.13', text: '¿Existe plan de respaldo y recuperación de modelos ante incidentes o pérdida de datos?', options: ['a) No', 'b) En desarrollo', 'c) Manual básico', 'd) Documentado y probado'], asis_idx: 2, tobe_idx: 3, evidencia_tecnificate: 'Se realiza respaldo manual básico en GitHub de los flujos JSON de n8n, scripts de modelos y plantillas de prompts, junto con snapshots semanales del Hosting VPS.', meta_tobe: 'Plan de Continuidad y Recuperación (BCP/DRP) automatizado con versionamiento de modelos, artefactos y datasets (RPO < 4h, RTO < 2h) y mecanismo de fallback a operación determinista.' },
  { id: 15, cat_key: 'ISO_27090_27091', cat_label: 'Ciberseguridad (ISO 27090/27091)', framework: 'Marco: ISO 27090 / 27091 – Ciberseguridad aplicada a IA', iso_cross: 'ISO/IEC 42001 Cl. 7.2 & 7.3 / ISO/IEC 27001 Cl. 7.2 / COBIT APO07', text: '¿El personal recibe capacitación en ciberseguridad aplicada a IA?', options: ['a) No', 'b) Ocasional', 'c) Periódica', 'd) Continua y obligatoria'], asis_idx: 1, tobe_idx: 2, evidencia_tecnificate: 'Se han realizado socializaciones ocasionales entre los 5 ingenieros de desarrollo sobre el riesgo de pegar credenciales o datos de clientes de ERP Apolo en chats de IA públicos.', meta_tobe: 'Programa periódico trimestral de formación en ingeniería segura de prompts, OWASP LLM Top 10 y protección de datos personales en sistemas de IA documentado en AulaCloud & Wiki.' },
  { id: 16, cat_key: 'ISO_27090_27091', cat_label: 'Ciberseguridad (ISO 27090/27091)', framework: 'Marco: ISO 27090 / 27091 – Ciberseguridad aplicada a IA', iso_cross: 'ISO/IEC 27001 Anexo A.8.16 / COBIT DSS01 & MEA01', text: '¿Se utilizan herramientas automatizadas para monitorear amenazas en sistemas de IA?', options: ['a) No', 'b) En prueba', 'c) En algunas áreas', 'd) Implementadas globalmente'], asis_idx: 1, tobe_idx: 2, evidencia_tecnificate: 'Se encuentra en fase de prueba el monitoreo automatizado mediante nodos validadores en n8n que inspeccionan anomalías en payloads JSON y consumo inusual de tokens de API.', meta_tobe: 'Guardrails automatizados de validación de entradas/salidas en los agentes de n8n y alertas en tiempo real de consumo, latencia y anomalías en el Dashboard CIO.' },
  { id: 17, cat_key: 'ISO_27090_27091', cat_label: 'Ciberseguridad (ISO 27090/27091)', framework: 'Marco: ISO 27090 / 27091 – Ciberseguridad aplicada a IA', iso_cross: 'ITIL v4 Release & Deployment Management / ISO/IEC 5338 / ISO 27001 A.8.19', text: '¿Existen políticas de actualización y parcheo de seguridad para modelos IA?', options: ['a) No', 'b) Parcialmente', 'c) Manuales ocasionales', 'd) Automáticas y verificadas'], asis_idx: 1, tobe_idx: 3, evidencia_tecnificate: 'Las actualizaciones de librerías de Python/Node.js, conectores de n8n y versiones del modelo Gemini se aplican parcialmente sin un calendario estandarizado de gestión de cambios.', meta_tobe: 'Política formal bajo ITIL v4 Change Enablement con escaneo automático de dependencias (Dependabot) y pruebas de regresión antes de actualizar modelos en producción.' },
  { id: 18, cat_key: 'ISO_42001_42005', cat_label: 'Gestión IA (ISO 42001-42005)', framework: 'Marco: ISO 42001 - 42005 – Gestión y gobernanza del ciclo de vida', iso_cross: 'ISO/IEC 42001 Cl. 4.1 & 6.2 / ISO/IEC 38507 / COBIT APO02', text: '¿Existe una estrategia formal de adopción de IA alineada con los objetivos del negocio?', options: ['a) No', 'b) En formulación', 'c) Parcialmente definida', 'd) Totalmente implementada'], asis_idx: 2, tobe_idx: 3, evidencia_tecnificate: 'Parcialmente definida dentro del PETI (inversión US$3,300 vs. beneficio esperado US$4,267.69, relación B/C = 1.29x), enfocada en usar automatización e IA para reducir el 80% de reproceso manual (D6) y el 20% de deserción de clientes (D5).', meta_tobe: 'Estrategia de IA formalmente integrada al Balanced Scorecard (BSC) de TI y al Sistema de Gestión de IA (ISO/IEC 42001) con metas trimestrales de valor y retorno de inversión.' },
  { id: 19, cat_key: 'ISO_42001_42005', cat_label: 'Gestión IA (ISO 42001-42005)', framework: 'Marco: ISO 42001 - 42005 – Gestión y gobernanza del ciclo de vida', iso_cross: 'ISO/IEC 42001 Cl. 6.1.2 & 6.1.4 / ISO/IEC 42005:2025 / ISO/IEC 23894', text: '¿Se evalúan los riesgos en cada proyecto de IA antes de su despliegue?', options: ['a) No', 'b) En algunos proyectos', 'c) Con revisiones periódicas', 'd) En todos los proyectos con documentación formal'], asis_idx: 1, tobe_idx: 3, evidencia_tecnificate: 'Se evaluaron riesgos operativos en el flujo automatizado de n8n antes de conectarlo al Dashboard, pero el piloto predictivo en Apolo Académico no tuvo Evaluación de Impacto del Sistema de IA (ISO/IEC 42005).', meta_tobe: 'Compuerta obligatoria (Stage-Gate) de Evaluación de Riesgos (ISO/IEC 23894) y Evaluación de Impacto de IA (ISO/IEC 42005) previa al paso a producción de cualquier funcionalidad de IA.' },
  { id: 20, cat_key: 'ISO_42001_42005', cat_label: 'Gestión IA (ISO 42001-42005)', framework: 'Marco: ISO 42001 - 42005 – Gestión y gobernanza del ciclo de vida', iso_cross: 'ISO/IEC 42001 Cl. 9.1 / COBIT MEA01 / ISO/IEC 38500:2024 Monitorear', text: '¿Se miden los resultados de IA mediante indicadores de desempeño (KPIs)?', options: ['a) No', 'b) En diseño', 'c) En algunos modelos', 'd) En todos los sistemas implementados'], asis_idx: 2, tobe_idx: 3, evidencia_tecnificate: 'Se miden KPIs operativos en el flujo n8n y en el Dashboard CIO, tales como tiempo de respuesta de tickets, defectos por release y disponibilidad SLA, faltando métricas de precisión/F1-score para todos los modelos.', meta_tobe: 'Tablero integral de KPIs técnicos (F1-score, precisión, latencia, drift) y de negocio (reducción de churn, ahorro en horas de reproceso) para el 100% de los sistemas de IA.' },
  { id: 21, cat_key: 'ISO_42001_42005', cat_label: 'Gestión IA (ISO 42001-42005)', framework: 'Marco: ISO 42001 - 42005 – Gestión y gobernanza del ciclo de vida', iso_cross: 'ISO/IEC 5338:2023 Cl. 6.4.10 / ISO/IEC 42001 Anexo A.6.2.6', text: '¿Se actualizan los modelos de IA según cambios en los datos o el contexto operativo?', options: ['a) No', 'b) Esporádicamente', 'c) Según revisión programada', 'd) Actualización continua documentada'], asis_idx: 1, tobe_idx: 2, evidencia_tecnificate: 'Los prompts de los agentes en n8n y los pesos del piloto predictivo escolar se ajustan esporádicamente cuando los usuarios reportan clasificaciones inexactas.', meta_tobe: 'Reentrenamiento y recalibración programada al cierre de cada período académico (en Apolo Académico) y cada trimestre comercial (en CRM y ERP Apolo).' },
  { id: 22, cat_key: 'ISO_42001_42005', cat_label: 'Gestión IA (ISO 42001-42005)', framework: 'Marco: ISO 42001 - 42005 – Gestión y gobernanza del ciclo de vida', iso_cross: 'ISO/IEC 38507:2022 / ISO/IEC 42001 Cl. 5.3 / COBIT EDM01', text: '¿Existe comité o figura formal encargada de la gobernanza de IA?', options: ['a) No', 'b) En creación', 'c) Parcialmente activo', 'd) Formalmente establecido con funciones definidas'], asis_idx: 1, tobe_idx: 3, evidencia_tecnificate: 'Se encuentra en creación el Comité de Gobernanza de TI e IA de TECNIFICATE S.A.S., articulando al Gerente General/CIO, el Líder de Desarrollo y el Coordinador de Soporte/QA.', meta_tobe: 'Comité de Gobernanza de TI e IA formalmente constituido con acta de creación, sesiones mensuales y autoridad de aprobación/veto sobre despliegues de IA.' },
  { id: 23, cat_key: 'ISO_42001_42005', cat_label: 'Gestión IA (ISO 42001-42005)', framework: 'Marco: ISO 42001 - 42005 – Gestión y gobernanza del ciclo de vida', iso_cross: 'ISO/IEC 5338:2023 (Ciclo de vida de IA) / ISO/IEC 42001 Anexo A.6', text: '¿Los proyectos de IA cuentan con ciclo de vida documentado (planeación, despliegue, monitoreo, retiro)?', options: ['a) No', 'b) Parcialmente', 'c) Documentado en algunos casos', 'd) Completamente documentado y aplicado'], asis_idx: 1, tobe_idx: 2, evidencia_tecnificate: 'El flujo automatizado de n8n y su integración con el Dashboard CIO están documentados en GitBook, pero los demás desarrollos con IA carecen de fases formales de validación y retiro bajo ISO/IEC 5338.', meta_tobe: 'Estándar de ciclo de vida de IA basado en ISO/IEC 5338:2023 documentado en AulaCloud & Wiki y aplicado a los proyectos principales de la empresa.' },
  { id: 24, cat_key: 'ISO_23894', cat_label: 'IA Explicable (ISO 23894)', framework: 'Marco: ISO 23894 – IA Explicable', iso_cross: 'ISO/IEC 23894:2023 / ISO/IEC 42001 Anexo A.5 & A.8 / Principios OCDE AI', text: '¿Los resultados de la IA son comprensibles y explicables para usuarios no técnicos?', options: ['a) No', 'b) En algunos sistemas', 'c) En la mayoría', 'd) En todos los modelos críticos'], asis_idx: 1, tobe_idx: 3, evidencia_tecnificate: 'Los resúmenes ejecutivos generados por el flujo n8n son comprensibles para la gerencia, pero las alertas del piloto de riesgo académico en Apolo Académico entregan un puntaje numérico sin desglosar los factores causales para los docentes.', meta_tobe: 'Explicaciones en lenguaje natural y desglose de variables determinantes en todos los modelos críticos (alertas académicas, riesgo de churn en CRM y triaje de soporte).' },
  { id: 25, cat_key: 'ISO_23894', cat_label: 'IA Explicable (ISO 23894)', framework: 'Marco: ISO 23894 – IA Explicable', iso_cross: 'ISO/IEC 42001 Anexo A.8.2 / EU AI Act Art. 50 / Circular USC DGI 001', text: '¿La empresa informa claramente al usuario cuando interactúa con un sistema de IA?', options: ['a) No', 'b) En algunos canales', 'c) En la mayoría', 'd) Siempre, de forma visible y comprensible'], asis_idx: 1, tobe_idx: 3, evidencia_tecnificate: 'Los correos automáticos del flujo de gobernanza en n8n indican que fueron generados de forma automatizada, pero el canal de recepción de tickets del CRM aún no incluye aviso explícito de asistencia por IA.', meta_tobe: 'Etiquetado visible y declaración de transparencia (Asistido por IA - Sujeto a validación humana) en todas las interfaces de Apolo Académico, ERP Apolo y CRM.' },
  { id: 26, cat_key: 'ISO_23894', cat_label: 'IA Explicable (ISO 23894)', framework: 'Marco: ISO 23894 – IA Explicable', iso_cross: 'ISO/IEC 23894:2023 / NIST AI RMF MEASURE 2.9 / ISO/IEC TR 24028', text: '¿Se utilizan herramientas o reportes explicativos (SHAP, LIME, etc.) para interpretar decisiones algorítmicas?', options: ['a) No', 'b) En pruebas', 'c) En algunos modelos', 'd) En todos los modelos críticos'], asis_idx: 0, tobe_idx: 2, evidencia_tecnificate: 'Actualmente no se utilizan técnicas de interpretabilidad matemática post-hoc (como SHAP o LIME) en los modelos analíticos de deserción estudiantil ni de predicción de churn comercial.', meta_tobe: 'Implementación de valores SHAP (SHapley Additive exPlanations) en los modelos tabulares de Apolo Académico y CRM para auditar el peso de cada variable en cada predicción.' },
  { id: 27, cat_key: 'ISO_23894', cat_label: 'IA Explicable (ISO 23894)', framework: 'Marco: ISO 23894 – IA Explicable', iso_cross: 'ISO/IEC 42001 Anexo A.6.2.8 / ISO/IEC 23894 / COBIT DSS06', text: '¿Existen registros auditables de las decisiones automatizadas tomadas por IA?', options: ['a) No', 'b) Parciales', 'c) Por modelo', 'd) Completo y revisado periódicamente'], asis_idx: 1, tobe_idx: 2, evidencia_tecnificate: 'Existen registros parciales gracias a la bitácora automatizada en Google Sheets y logs de ejecución de n8n, pero no se almacenan los vectores de entrada/salida ni la versión del prompt en cada inferencia del CRM.', meta_tobe: 'Log inmutable de auditoría por modelo (timestamp, versión de prompt/modelo, hash de entrada, salida sugerida y decisión final del revisor humano).' },
  { id: 28, cat_key: 'CONPES_4144', cat_label: 'Marco Nacional (CONPES 4144)', framework: 'Marco: CONPES 4144 – Política nacional de IA', iso_cross: 'CONPES 4144 (Feb 2025) / Ley 1581 de 2012 / Informe ONU IA 2024', text: '¿La empresa aplica los lineamientos del CONPES 4144 en su estrategia de IA?', options: ['a) No', 'b) En evaluación', 'c) Parcialmente adoptado', 'd) Integrado formalmente'], asis_idx: 1, tobe_idx: 3, evidencia_tecnificate: 'La empresa se encuentra evaluando los 6 ejes del CONPES 4144 (Ética y Gobernanza, Datos e Infraestructura, I+D+i, Talento Digital, Mitigación de Riesgos y Adopción Productiva) para alinearlos con su PETI.', meta_tobe: 'Integración formal de los lineamientos del CONPES 4144 en la planeación estratégica de TECNIFICATE S.A.S. para licitaciones con instituciones educativas y pymes en Cundinamarca.' },
  { id: 29, cat_key: 'CONPES_4144', cat_label: 'Marco Nacional (CONPES 4144)', framework: 'Marco: CONPES 4144 – Política nacional de IA', iso_cross: 'CONPES 4144 Eje Talento / Informe ONU 2024 Rec. 4 / Circular USC DGI 001', text: '¿Participa la empresa en programas públicos de formación o adopción ética de IA?', options: ['a) No', 'b) En planeación', 'c) En ejecución', 'd) Participación activa y continua'], asis_idx: 1, tobe_idx: 2, evidencia_tecnificate: 'Se encuentra en planeación la postulación del equipo de 5 desarrolladores a los programas de formación en IA y transformación digital de MinTIC, SENA y Cámara de Comercio de Girardot.', meta_tobe: 'Ejecución continua de rutas de certificación pública/académica en IA responsable para el 100% del equipo técnico y talleres de alfabetización digital para colegios clientes.' },
  { id: 30, cat_key: 'CONPES_4144', cat_label: 'Marco Nacional (CONPES 4144)', framework: 'Marco: CONPES 4144 – Política nacional de IA', iso_cross: 'CONPES 4144 / Informe ONU 2024 (IA en beneficio de la Humanidad) / ISO 38507', text: '¿Promueve la organización el uso ético, inclusivo y sostenible de la IA?', options: ['a) No', 'b) Esporádicamente', 'c) A través de iniciativas internas', 'd) Como parte de su cultura corporativa'], asis_idx: 2, tobe_idx: 3, evidencia_tecnificate: 'Se promueve a través de iniciativas internas como el principio de supervisión humana (la IA es apoyo, no sustituto del criterio profesional) y el diseño accesible de Apolo Académico para colegios de Girardot.', meta_tobe: 'Cultura corporativa de IA ética, inclusiva y ambientalmente eficiente (optimización de cómputo y modelos ligeros) institucionalizada en todos los productos y servicios de TECNIFICATE S.A.S.' },
];

export const HOJA_RUTA_IA = [
  { horizonte: '0–6 meses', codigo: 'ACT-01', iniciativa: 'Comité de gobernanza de TI e IA y política del sistema de gestión', marcos: 'ISO/IEC 42001, 38507, 38500', preguntas: 'Q2 Q5 Q9 Q18 Q22', entregable: 'Acta del comité, política firmada y matriz RACI', usd: 450, responsable: 'Gerente General / CIO' },
  { horizonte: '0–6 meses', codigo: 'ACT-02', iniciativa: 'Inventario de activos de IA y clasificación de riesgo', marcos: 'ISO/IEC 42001 A.4.2, 42005, EU AI Act', preguntas: 'Q1 Q6 Q19 Q25', entregable: 'Fichas de modelo y de datos; avisos de uso de IA', usd: 350, responsable: 'Líder de arquitectura' },
  { horizonte: '0–6 meses', codigo: 'ACT-03', iniciativa: 'Anonimización de datos personales y control de acceso por entorno', marcos: 'ISO/IEC 27001, 27090, 27091', preguntas: 'Q8 Q10 Q11 Q12', entregable: 'Nodo de anonimización en n8n y cifrado de conjuntos de datos', usd: 600, responsable: 'Ingeniero DevSecOps' },
  { horizonte: '6–12 meses', codigo: 'ACT-04', iniciativa: 'Explicabilidad (SHAP) y auditoría de sesgos', marcos: 'ISO/IEC 23894, NIST AI RMF', preguntas: 'Q3 Q24 Q26 Q27', entregable: 'Panel explicativo y registro inmutable de inferencias', usd: 750, responsable: 'Ingeniero de datos' },
  { horizonte: '6–12 meses', codigo: 'ACT-05', iniciativa: 'Ciclo de vida de IA y protocolo de incidentes', marcos: 'ISO/IEC 5338, ITIL v4, ISO/IEC 20000-1', preguntas: 'Q4 Q14 Q17 Q21 Q23', entregable: 'Manual de ciclo de vida y protocolo de respuesta menor a 24 h', usd: 550, responsable: 'Coordinador de QA y soporte' },
  { horizonte: '12–18 meses', codigo: 'ACT-06', iniciativa: 'Controles automáticos, pruebas de seguridad y telemetría en Consola CIO', marcos: 'ISO/IEC 27090, COBIT 2019 MEA01', preguntas: 'Q7 Q13 Q16 Q20', entregable: 'Monitoreo de deriva y seguridad en tiempo real', usd: 350, responsable: 'CIO y líder técnico' },
  { horizonte: '12–18 meses', codigo: 'ACT-07', iniciativa: 'Adopción del CONPES 4144, formación del equipo y auditoría interna', marcos: 'CONPES 4144, ISO/IEC 42006', preguntas: 'Q15 Q28 Q29 Q30', entregable: 'Equipo certificado y auditoría interna del sistema de gestión', usd: 250, responsable: 'Gerente General / CIO' },
] as const;
