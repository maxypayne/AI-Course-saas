import { randomUUID } from 'node:crypto';
import { conversationStore } from '../storage/index.js';
import type { ChatInput, ChatOutput, Message } from '../types.js';
import { buildSystemPrompt } from './context.service.js';
import { generateReply } from './openai.service.js';
import { loadResources } from './resources.service.js';

const MAX_STORED_MESSAGES = 100;

export async function chat({ message, session_id }: ChatInput): Promise<ChatOutput> {
  const sessionId = session_id ?? randomUUID();
  const resources = await loadResources();
  const systemPrompt = buildSystemPrompt(resources);
  const history = await conversationStore.load(sessionId);
  const userTimestamp = new Date().toISOString();
  const response = await generateReply(systemPrompt, history, message);

  const updatedHistory: Message[] = [
    ...history,
    { role: 'user', content: message, timestamp: userTimestamp },
    { role: 'assistant', content: response, timestamp: new Date().toISOString() },
  ];
  await conversationStore.save(sessionId, updatedHistory.slice(-MAX_STORED_MESSAGES));

  return { response, session_id: sessionId };
}
