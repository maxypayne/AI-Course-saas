import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { assertSessionId } from '../middleware/validate.js';
import type { ConversationStore, Message } from '../types.js';

function isMessage(value: unknown): value is Message {
  if (!value || typeof value !== 'object') return false;
  const message = value as Record<string, unknown>;
  return (message.role === 'user' || message.role === 'assistant')
    && typeof message.content === 'string'
    && typeof message.timestamp === 'string'
    && Number.isFinite(Date.parse(message.timestamp));
}

export class LocalConversationStore implements ConversationStore {
  async load(sessionId: string): Promise<Message[]> {
    assertSessionId(sessionId);
    const filePath = path.join(config.memoryDir, `${sessionId}.json`);
    let content: string;
    try {
      content = await readFile(filePath, 'utf8');
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
        return [];
      }
      throw error;
    }

    const messages: unknown = JSON.parse(content);
    if (!Array.isArray(messages) || !messages.every(isMessage)) {
      throw new Error('Historique local invalide : une liste de messages est attendue.');
    }
    return messages;
  }

  async save(sessionId: string, messages: Message[]): Promise<void> {
    assertSessionId(sessionId);
    const filePath = path.join(config.memoryDir, `${sessionId}.json`);
    const temporaryPath = path.join(config.memoryDir, `${sessionId}.${randomUUID()}.tmp`);

    await mkdir(config.memoryDir, { recursive: true });
    try {
      await writeFile(temporaryPath, JSON.stringify(messages, null, 2), 'utf8');
      await rename(temporaryPath, filePath);
    } catch (error) {
      try {
        await rm(temporaryPath, { force: true });
      } catch (cleanupError) {
        throw new AggregateError([error, cleanupError], 'Échec de sauvegarde et de nettoyage du fichier temporaire.');
      }
      throw error;
    }
  }
}
