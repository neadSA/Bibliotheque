import { Router } from "express";
import Anthropic from "@anthropic-ai/sdk";
import db from "../lib/db";
import { optionalAuth } from "../middleware/auth";

const router = Router();

const anthropic = new Anthropic({ apiKey: process.env["ANTHROPIC_API_KEY"] });

router.post("/chat", optionalAuth, async (req, res) => {
  const { messages, context } = req.body as {
    messages: Array<{ role: "user" | "assistant"; content: string }>;
    context?: { books?: unknown[]; movies?: unknown[] };
  };

  if (!messages?.length) {
    res.status(400).json({ error: "messages required" });
    return;
  }

  // Build system prompt with catalog context
  const books = (db.prepare("SELECT title, author, genre, year FROM books ORDER BY title").all() as Array<{ title: string; author: string; genre: string; year: number }>);
  const movies = (db.prepare("SELECT title, director, genre, year FROM movies ORDER BY title").all() as Array<{ title: string; director: string; genre: string; year: number }>);

  const bookList = books.map(b => `"${b.title}" by ${b.author} (${b.genre}, ${b.year})`).join("\n");
  const movieList = movies.map(m => `"${m.title}" dir. ${m.director} (${m.genre}, ${m.year})`).join("\n");

  const system = `You are the Bibliothèque AI Librarian — a warm, knowledgeable assistant helping users discover and discuss books and movies.

You have access to the Bibliothèque catalog:

BOOKS IN CATALOG:
${bookList}

MOVIES IN CATALOG:
${movieList}

Guidelines:
- Give thoughtful, personalised recommendations based on user tastes
- Reference specific books/movies from the catalog when relevant
- Be concise but enthusiastic — 2–4 paragraphs max
- If asked about something not in the catalog, you can still discuss it and suggest similar catalog items
- Use light markdown (bold for titles, bullet lists) for readability`;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    const stream = anthropic.messages.stream({
      model: "claude-sonnet-4-6",
      max_tokens: 8192,
      system,
      messages,
    });

    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        res.write(`data: ${JSON.stringify({ content: event.delta.text })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    const msg = err instanceof Error ? err.message : "AI error";
    res.write(`data: ${JSON.stringify({ error: msg })}\n\n`);
    res.end();
  }
});

export default router;
