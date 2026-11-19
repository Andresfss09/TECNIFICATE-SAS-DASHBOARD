/** Punto de entrada: fuentes, estilos, caché de datos, sesión, avisos y rutas. */
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource/instrument-sans/400.css';
import '@fontsource/instrument-sans/500.css';
import '@fontsource/instrument-sans/600.css';
import '@fontsource/instrument-sans/700.css';
import '@fontsource/instrument-sans/400-italic.css';
import './estilos.css';
import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { clienteConsultas } from './api/consultas';
import { Aplicacion } from './Aplicacion';
import { ProveedorAvisos } from './componentes/Avisos';
import { aplicarTema, temaGuardado } from './marco/tema';
import { ProveedorSesion } from './sesion/Sesion';

aplicarTema(temaGuardado());

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <QueryClientProvider client={clienteConsultas}>
      <BrowserRouter>
        <ProveedorAvisos>
          <ProveedorSesion>
            <Aplicacion />
          </ProveedorSesion>
        </ProveedorAvisos>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
