/** Zod con los mensajes de validación en español. Todos los esquemas importan `z` desde aquí. */
import { z } from 'zod';

z.config(z.locales.es());

export { z };
