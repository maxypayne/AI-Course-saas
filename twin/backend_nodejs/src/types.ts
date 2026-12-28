export interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface ChatInput {
  message: string;
  session_id?: string;
}

export interface ChatOutput {
  response: string;
  session_id: string;
}

export interface PersonalResources {
  facts: Record<string, unknown>;
  summary: string;
  style: string;
  linkedin: string;
}

export interface ConversationStore {
  load(sessionId: string): Promise<Message[]>;
  save(sessionId: string, messages: Message[]): Promise<void>;
}
