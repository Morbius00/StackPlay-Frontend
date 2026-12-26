/**
 * The site's security policy forbids turning text into code. Zod tries it once to see whether it may,
 * which the browser reports as a violation; telling it not to try keeps the console clean.
 * Imported before anything that builds a schema.
 */
import { config } from 'zod';

config({ jitless: true });
