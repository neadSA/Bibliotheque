import { Router } from "express";
import db from "../lib/db";
import { requireAuth, optionalAuth } from "../middleware/auth";

const router = Router();

router.get("/reviews/:type/:id", optionalAuth, (req, res) => {
  const { type, id } = req.params as { type: string; id: string };
  if (!["book", "movie"].includes(type)) {
    res.status(400).json({ error: "type must be book or movie" });
    return;
  }
  const reviews = db.prepare(`
    SELECT r.*, u.username
    FROM reviews r
    JOIN users u ON r.user_id = u.id
    WHERE r.item_id = ? AND r.item_type = ?
    ORDER BY r.created_at DESC
  `).all(Number(id), type) as Array<{ rating: number; [key: string]: unknown }>;

  const avg = reviews.length
    ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
    : null;

  const userReview = req.auth
    ? (db.prepare(
        "SELECT * FROM reviews WHERE user_id = ? AND item_id = ? AND item_type = ?"
      ).get(req.auth.userId, Number(id), type) ?? null)
    : null;

  res.json({ reviews, avg_rating: avg, total: reviews.length, user_review: userReview });
});

router.post("/reviews", requireAuth, (req, res) => {
  const userId = req.auth!.userId;
  const { item_id, item_type, rating, review_text } = req.body as {
    item_id?: number;
    item_type?: string;
    rating?: number;
    review_text?: string;
  };
  if (!item_id || !item_type || !["book", "movie"].includes(item_type)) {
    res.status(400).json({ error: "item_id and item_type (book|movie) are required" });
    return;
  }
  if (!rating || rating < 1 || rating > 5) {
    res.status(400).json({ error: "rating must be between 1 and 5" });
    return;
  }
  try {
    db.prepare(`
      INSERT INTO reviews (user_id, item_id, item_type, rating, review_text)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (user_id, item_id, item_type)
      DO UPDATE SET rating = excluded.rating, review_text = excluded.review_text, created_at = datetime('now')
    `).run(userId, item_id, item_type, rating, review_text ?? "");
    res.status(201).json({ saved: true });
  } catch (err) {
    req.log.error({ err }, "Failed to save review");
    res.status(500).json({ error: "Failed to save review" });
  }
});

export default router;
