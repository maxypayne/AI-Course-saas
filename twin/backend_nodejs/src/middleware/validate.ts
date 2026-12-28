import type { RequestHandler } from 'express';
import { HttpError } from '../errors.js';

// Un identifiant ne doit jamais pouvoir devenir un chemin comme ../../secret.
const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function assertSessionId(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !uuidV4.test(value)) {
    throw new HttpError(400, 'session_id doit être un UUID v4.');
  }
}

export const validateChat: RequestHandler = (req, _res, next) => {
  const body: unknown = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Un objet JSON est attendu.');
  }
  const { message, session_id } = body as Record<string, unknown>;
  if (typeof message !== 'string' || !message.trim() || message.length > 4000) {
    throw new HttpError(400, 'message doit contenir entre 1 et 4000 caractères.');
  }
  if (session_id !== undefined) assertSessionId(session_id);
  req.body = { message: message.trim(), ...(session_id ? { session_id } : {}) };
  next();
};
