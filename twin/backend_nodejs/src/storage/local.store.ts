import { ExerciseNotImplementedError } from '../errors.js';
import { assertSessionId } from '../middleware/validate.js';
import type { ConversationStore, Message } from '../types.js';

export class LocalConversationStore implements ConversationStore {
  async load(sessionId: string): Promise<Message[]> {
    assertSessionId(sessionId);
    // TODO N3 : lire <config.memoryDir>/<sessionId>.json ; ENOENT => [].
    // Un JSON corrompu doit remonter comme erreur, pas devenir un historique vide.
    throw new ExerciseNotImplementedError('N3 — lire la mémoire locale');
  }

  async save(sessionId: string, _messages: Message[]): Promise<void> {
    assertSessionId(sessionId);
    // TODO N3 : mkdir recursive, écrire du JSON UTF-8 dans un fichier temporaire,
    // puis rename vers la destination pour éviter un fichier partiellement écrit.
    throw new ExerciseNotImplementedError('N3 — sauvegarder la mémoire locale');
  }
}
