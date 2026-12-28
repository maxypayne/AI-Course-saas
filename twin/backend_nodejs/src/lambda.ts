import serverless from 'serverless-http';
import { app } from './app.js';

// Équivalent de Mangum dans le cours Python : événement HTTP API -> Express.
export const handler = serverless(app);
