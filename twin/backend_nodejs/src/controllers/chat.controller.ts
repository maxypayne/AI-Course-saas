import type { RequestHandler } from 'express';
import { chat } from '../services/chat.service.js';
import { conversationStore } from '../storage/index.js';
import { assertSessionId } from '../middleware/validate.js';

export const postChat: RequestHandler = async (req, res) => {
  res.json(await chat(req.body));
};

export const getConversation: RequestHandler = async (req, res) => {
  const sessionId = req.params.sessionId;
  assertSessionId(sessionId);
  res.json({ session_id: sessionId, messages: await conversationStore.load(sessionId) });
};
