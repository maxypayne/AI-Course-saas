import './env.js';
import { app } from './app.js';
import { config } from './config.js';

// Seulement en local : Lambda appelle un handler, sans écouter sur ce port.
app.listen(config.port, '127.0.0.1', () => {
  console.log(`Twin API : http://localhost:${config.port} — exercices N1 à N7 à compléter`);
});
