// Équivalent JavaScript de index.py, à exécuter côté serveur.
// Prérequis : npm install openai et variable OPENAI_API_KEY définie.
// Pour l'utiliser comme route Next.js : placer ce fichier dans pages/api/index.js.
// Ici, il sert d'exemple à côté de la version Python, sans la remplacer.
import OpenAI from "openai";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.writeHead(405);
    res.end("Method not allowed");
    return;
  }

  const controller = new AbortController();
  const onClose = () => controller.abort();
  res.on("close", onClose);

  try {
    const client = new OpenAI();
    const prompt = [{
      role: "user",
      content: "Reply with a new business idea for AI Agents, formatted with headings, sub-headings and bullet points",
    }];

    const stream = await client.chat.completions.create({
      model: "gpt-5-nano",
      messages: prompt,
      stream: true,
    }, { signal: controller.signal });

    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    });

    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content;
      if (text) {
        // Même format SSE que le générateur Python, y compris les sauts de ligne.
        for (const line of text.split("\n")) {
          res.write(`data: ${line}\n`);
        }
        res.write("\n");
      }
    }
  } catch {
    if (!res.destroyed && !res.headersSent) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.write(JSON.stringify({ error: "Unable to generate an idea" }));
    }
  } finally {
    res.off("close", onClose);
    if (!res.destroyed) res.end();
  }
}
