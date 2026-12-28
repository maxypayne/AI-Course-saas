import type { ErrorRequestHandler } from 'express';
import { HttpError } from '../errors.js';

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ detail: error.message });
    return;
  }
  if (error?.type === 'entity.parse.failed') {
    res.status(400).json({ detail: 'JSON invalide.' });
    return;
  }
  if (error?.type === 'entity.too.large') {
    res.status(413).json({ detail: 'Corps de requête trop volumineux.' });
    return;
  }
  // Ne pas journaliser le corps, l'historique, les secrets ou la réponse du SDK.
  console.error(JSON.stringify({ event: 'request_failed', name: error?.name ?? 'Error' }));
  res.status(500).json({ detail: 'Erreur interne du serveur.' });
};
