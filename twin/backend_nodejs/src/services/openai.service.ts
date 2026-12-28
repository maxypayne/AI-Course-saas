import { ExerciseNotImplementedError } from '../errors.js';
import type { Message } from '../types.js';

export async function generateReply(
  systemPrompt: string,
  history: Message[],
  message: string,
): Promise<string> {
  // N7 remplacera la lecture locale par loadOpenAIKey pour AWS.
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY doit être configurée côté serveur.');
  }

  const client = new OpenAI({ apiKey, timeout: 20_000, maxRetries: 0 });
  const completion = await client.chat.completions.create({
    model: config.openaiModel,
    messages: [
      { role: 'system', content: systemPrompt },
      ...history.slice(-10).map(({ role, content }) => ({ role, content })),
      { role: 'user', content: message },
    ],
    max_completion_tokens: 500,
  });

  const reply = completion.choices[0]?.message.content?.trim();
  if (!reply) {
    throw new Error('OpenAI a retourné une réponse vide.');
  }
  return reply;
}

export async function loadOpenAIKey(): Promise<string> {
  // TODO N7 : local = variable d'environnement ; Lambda = Secrets Manager.
  // GetSecretValueCommand avec config.openaiSecretArn. SecretString contient
  // directement la clé (pas un objet JSON). Ne jamais afficher sa valeur.
  throw new ExerciseNotImplementedError('N7 — lire la clé OpenAI');
}
import OpenAI from 'openai';
import { config } from '../config.js';
