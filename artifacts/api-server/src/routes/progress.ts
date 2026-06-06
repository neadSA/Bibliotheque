import { Router } from "express";
import db from "../lib/db";
import { requireAuth, optionalAuth } from "../middleware/auth";

const router = Router();

type StatusVal = "want_to" | "in_progress" | "completed";
const VALID: StatusVal[] = ["want_to", "in_progress", "completed"];

router.get("/progress", requireAuth, (req, res) => {
  const userId = req.auth!.userId;
  const rows = db.prepare(`
    SELECT p.item_id, p.item_type, p.status, p.updated_at
    FROM progress p
    WHERE p.user_id = ?
    ORDER BY p.updated_at DESC
  `).all(userId) as Array<{ item_id: number; item_type: string; status: string; updated_at: string }>;

  const books: Record<string, unknown>[] = [];
  const movies: Record<string, unknown>[] = [];

  for (const row of rows) {
    if (row.item_type === "book") {
      const item = db.prepare("SELECT * FROM books WHERE id = ?").get(row.item_id) as Record<string, unknown> | undefined;
      if (item) books.push({ ...item, status: row.status, updated_at: row.updated_at });
    } else {
      const item = db.prepare("SELECT * FROM movies WHERE id = ?").get(row.item_id) as Record<string, unknown> | undefined;
      if (item) movies.push({ ...item, status: row.status, updated_at: row.updated_at });
    }
  }
  res.json({ books, movies });
});

router.get("/progress/:type/:id", optionalAuth, (req, res) => {
  if (!req.auth) { res.json({ status: null }); return; }
  const { type, id } = req.params as { type: string; id: string };
  const row = db.prepare(
    "SELECT status FROM progress WHERE user_id = ? AND item_id = ? AND item_type = ?"
  ).get(req.auth.userId, Number(id), type) as { status: string } | undefined;
  res.json({ status: row?.status ?? null });
});

router.post("/progress", requireAuth, (req, res) => {
  const userId = req.auth!.userId;
  const { item_id, item_type, status } = req.body as {
    item_id?: number; item_type?: string; status?: string;
  };
  if (!item_id || !item_type || !["book", "movie"].includes(item_type)) {
    res.status(400).json({ error: "item_id and item_type (book|movie) are required" });
    return;
  }
  if (!status || !VALID.includes(status as StatusVal)) {
    res.status(400).json({ error: "status must be want_to, in_progress, or completed" });
    return;
  }
  db.prepare(`
    INSERT INTO progress (user_id, item_id, item_type, status)
    VALUES (?, ?, ?, ?)
    ON CONFLICT (user_id, item_id, item_type)
    DO UPDATE SET status = excluded.status, updated_at = datetime('now')
  `).run(userId, item_id, item_type, status);
  res.status(201).json({ saved: true });
});

router.delete("/progress/:type/:id", requireAuth, (req, res) => {
  const userId = req.auth!.userId;
  const { type, id } = req.params as { type: string; id: string };
  db.prepare(
    "DELETE FROM progress WHERE user_id = ? AND item_id = ? AND item_type = ?"
  ).run(userId, Number(id), type);
  res.json({ removed: true });
});

export default router;
