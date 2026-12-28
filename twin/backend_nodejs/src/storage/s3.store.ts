import { ExerciseNotImplementedError } from '../errors.js';
import { assertSessionId } from '../middleware/validate.js';
import type { ConversationStore, Message } from '../types.js';

export class S3ConversationStore implements ConversationStore {
  async load(sessionId: string): Promise<Message[]> {
    assertSessionId(sessionId);
    // TODO N6 : GetObjectCommand, clé conversations/<sessionId>.json.
    // Body.transformToString(), JSON.parse ; seul NoSuchKey => [].
    throw new ExerciseNotImplementedError('N6 — lire la mémoire S3');
  }

  async save(sessionId: string, _messages: Message[]): Promise<void> {
    assertSessionId(sessionId);
    // TODO N6 : PutObjectCommand, même clé, ContentType application/json.
    throw new ExerciseNotImplementedError('N6 — sauvegarder la mémoire S3');
  }
}
