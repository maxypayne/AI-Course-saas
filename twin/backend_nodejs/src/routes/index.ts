import { Router } from 'express';
import { config } from '../config.js';
import { postChat, getConversation } from '../controllers/chat.controller.js';
import { validateChat } from '../middleware/validate.js';

export const router = Router();

router.get('/', (_req, res) => {
  res.json({ message: 'AI Digital Twin API — atelier TypeScript', storage: config.useS3 ? 'S3' : 'local' });
});

router.get('/health', (_req, res) => {
  // Test de vie uniquement : ne vérifie ni OpenAI, ni S3, ni les exercices.
  res.json({ status: 'healthy', use_s3: config.useS3 });
});

router.post('/chat', validateChat, postChat);
router.get('/conversation/:sessionId', getConversation);
