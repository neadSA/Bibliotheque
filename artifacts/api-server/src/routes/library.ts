import { Router } from "express";
import db from "../lib/db";
import { requireAuth } from "../middleware/auth";

const router = Router();

router.get("/library", requireAuth, (req, res) => {
  const userId = req.auth!.userId;
  const books = db.prepare(`
    SELECT b.*, l.saved_at
    FROM library l
    JOIN books b ON l.item_id = b.id
    WHERE l.user_id = ? AND l.item_type = 'book'
    ORDER BY l.saved_at DESC
  `).all(userId);
  const movies = db.prepare(`
    SELECT m.*, l.saved_at
    FROM library l
    JOIN movies m ON l.item_id = m.id
    WHERE l.user_id = ? AND l.item_type = 'movie'
    ORDER BY l.saved_at DESC
  `).all(userId);
  res.json({ books, movies });
});

router.post("/library", requireAuth, (req, res) => {
  const userId = req.auth!.userId;
  const { item_id, item_type } = req.body as { item_id?: number; item_type?: string };
  if (!item_id || !item_type || !["book", "movie"].includes(item_type)) {
    res.status(400).json({ error: "item_id and item_type (book|movie) are required" });
    return;
  }
  try {
    db.prepare(
      "INSERT OR IGNORE INTO library (user_id, item_id, item_type) VALUES (?, ?, ?)"
    ).run(userId, item_id, item_type);
    res.status(201).json({ saved: true });
  } catch (err) {
    req.log.error({ err }, "Failed to save to library");
    res.status(500).json({ error: "Failed to save item" });
  }
});

router.delete("/library/:type/:id", requireAuth, (req, res) => {
  const userId = req.auth!.userId;
  const { type, id } = req.params as { type: string; id: string };
  if (!["book", "movie"].includes(type)) {
    res.status(400).json({ error: "type must be book or movie" });
    return;
  }
  db.prepare(
    "DELETE FROM library WHERE user_id = ? AND item_id = ? AND item_type = ?"
  ).run(userId, Number(id), type);
  res.json({ removed: true });
});

export default router;
