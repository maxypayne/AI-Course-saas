import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { router } from './routes/index.js';
import { errorHandler } from './middleware/error-handler.js';

export const app = express();
app.disable('x-powered-by');
// Sur AWS, API Gateway sera l'unique propriétaire des en-têtes CORS.
if (!process.env.AWS_LAMBDA_FUNCTION_NAME) {
  app.use(cors({ origin: config.corsOrigins, methods: ['GET', 'POST', 'OPTIONS'] }));
}
app.use(express.json({ limit: '16kb' }));
app.use(router);
app.use((_req, res) => res.status(404).json({ detail: 'Route introuvable.' }));
app.use(errorHandler);
