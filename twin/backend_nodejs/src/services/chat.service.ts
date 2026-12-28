import { ExerciseNotImplementedError } from '../errors.js';
import type { ChatInput, ChatOutput } from '../types.js';

export async function chat(_input: ChatInput): Promise<ChatOutput> {
  // TODO N5 : randomUUID si session absente, loadResources, buildSystemPrompt,
  // store.load, generateReply, ajouter user + assistant avec timestamp, store.save.
  // Ne rien sauvegarder si OpenAI échoue ; garder au plus 100 messages en mémoire.
  // Retourner exactement { response, session_id } pour le frontend existant.
  throw new ExerciseNotImplementedError('N5 — relier les services du chat');
}
