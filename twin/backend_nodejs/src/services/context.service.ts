import { ExerciseNotImplementedError } from '../errors.js';
import type { PersonalResources } from '../types.js';

export function buildSystemPrompt(_resources: PersonalResources): string {
  // TODO N2 : construire le contexte système à partir des 4 ressources.
  // Dire explicitement que l'agent est un jumeau numérique ; ne rien inventer.
  throw new ExerciseNotImplementedError('N2 — construire le contexte système');
}
