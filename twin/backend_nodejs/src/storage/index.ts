import { config } from '../config.js';
import { LocalConversationStore } from './local.store.js';
import { S3ConversationStore } from './s3.store.js';
import type { ConversationStore } from '../types.js';

export const conversationStore: ConversationStore = config.useS3
  ? new S3ConversationStore()
  : new LocalConversationStore();
