import serverless from 'serverless-http';
import { app } from './app.js';

// Équivalent de Mangum dans le cours Python : événement HTTP API -> Express.
export const handler = serverless(app);

//curl http://localhost:8000/chat \
//   -H 'Content-Type: application/json' \
//   -d '{"message":"Quelle était ma question précédente ?","session_id":"REMPLACER_PAR_UUID_RECU"}'
//
// curl http://localhost:8000/conversation/REMPLACER_PAR_UUID_RECU
