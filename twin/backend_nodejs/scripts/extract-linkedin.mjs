import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PDFParse } from 'pdf-parse';

// Préparation locale uniquement : aucune donnée n'est envoyée à un service.
// Le PDF et son moteur de lecture ne seront pas embarqués dans Lambda.
const dataDir = new URL('../../data/', import.meta.url);
const parser = new PDFParse({ data: await readFile(new URL('linkedin.pdf', dataDir)) });
try {
  const { text } = await parser.getText();
  if (!text.trim()) throw new Error('PDF sans texte extractible : préparer linkedin.txt manuellement.');
  await writeFile(new URL('linkedin.txt', dataDir), text, 'utf8');
  console.log(`Texte extrait dans ${fileURLToPath(new URL('linkedin.txt', dataDir))}`);
} finally {
  await parser.destroy();
}
