import { ExerciseNotImplementedError } from '../errors.js';
import type { Message } from '../types.js';

export async function generateReply(
  _systemPrompt: string,
  _history: Message[],
  _message: string,
): Promise<string> {
  // TODO N4 : client OpenAI côté serveur ; chat.completions.create.
  // Limiter le contexte aux 10 derniers messages et retirer timestamp.
  // Configurer timeout: 20000, maxRetries: 0 pour rester sous la limite HTTP API.
  // En local : process.env.OPENAI_API_KEY ; sur AWS : TODO N7 ci-dessous.
  // Rejeter une réponse vide avant de sauvegarder l'historique.
  throw new ExerciseNotImplementedError('N4 — appeler OpenAI');
}

export async function loadOpenAIKey(): Promise<string> {
  // TODO N7 : local = variable d'environnement ; Lambda = Secrets Manager.
  // GetSecretValueCommand avec config.openaiSecretArn. SecretString contient
  // directement la clé (pas un objet JSON). Ne jamais afficher sa valeur.
  throw new ExerciseNotImplementedError('N7 — lire la clé OpenAI');
}
