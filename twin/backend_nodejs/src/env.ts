import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

// Même chemin depuis src/ (développement) et dist/ (production locale).
// En local, le fichier du backend prend priorité sur les variables héritées.
dotenv.config({
  path: fileURLToPath(new URL('../.env', import.meta.url)),
  quiet: true,
  override: true,
});
