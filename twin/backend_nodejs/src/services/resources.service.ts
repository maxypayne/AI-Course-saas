import { ExerciseNotImplementedError } from '../errors.js';
import type { PersonalResources } from '../types.js';
import {readFile} from "node:fs/promises";
import {config} from "../config.js";
import path from "node:path";

export async function loadResources(): Promise<PersonalResources> {
  // TODO N1 : lire facts.json, summary.txt, style.txt dans config.dataDir.
  const facts = await readFile(path.join(config.dataDir, 'summary.txt'), 'utf8');
  const summary = await readFile(path.join(config.dataDir, 'summary.txt'), 'utf8');
  const style = await readFile(path.join(config.dataDir, 'style.txt'), 'utf8');
  console.log(facts);
  console.log({summary, style});
  // Lire linkedin.txt s'il existe ; ignorer uniquement ENOENT pour ce fichier.
  // Vérifier facts.full_name et facts.name. Voir le guide pour les indices.
  throw new ExerciseNotImplementedError('N1 — charger les données personnelles');
}
