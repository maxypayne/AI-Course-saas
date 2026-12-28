import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import type { PersonalResources } from '../types.js';

export async function loadResources(): Promise<PersonalResources> {
  // Ces trois fichiers sont obligatoires : toute erreur de lecture est propagée.
  const [factsText, summary, style] = await Promise.all([
    readFile(path.join(config.dataDir, 'facts.json'), 'utf8'),
    readFile(path.join(config.dataDir, 'summary.txt'), 'utf8'),
    readFile(path.join(config.dataDir, 'style.txt'), 'utf8'),
  ]);

  const parsedFacts: unknown = JSON.parse(factsText);
  if (!parsedFacts || typeof parsedFacts !== 'object' || Array.isArray(parsedFacts)) {
    throw new Error('facts.json doit contenir un objet JSON.');
  }

  const facts = parsedFacts as Record<string, unknown>;
  for (const field of ['full_name', 'name']) {
    const value = facts[field];
    if (typeof value !== 'string' || !value.trim()) {
      throw new Error(`facts.json : ${field} doit être une chaîne non vide.`);
    }
  }

  // Seul le profil LinkedIn est facultatif. Les autres erreurs restent visibles.
  let linkedin: string;
  try {
    linkedin = await readFile(path.join(config.dataDir, 'linkedin.txt'), 'utf8');
  } catch (error) {
    if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') {
      throw error;
    }
    linkedin = 'Profil non fourni';
  }

  return { facts, summary, style, linkedin };
}
