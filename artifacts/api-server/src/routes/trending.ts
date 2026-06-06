import { Router } from "express";
import db from "../lib/db";

const router = Router();

router.get("/trending", (_req, res) => {
  const books = db.prepare(`
    SELECT b.*,
      AVG(r.rating) AS avg_rating,
      COUNT(r.id)   AS review_count
    FROM books b
    JOIN reviews r ON r.item_id = b.id AND r.item_type = 'book'
    GROUP BY b.id
    HAVING COUNT(r.id) >= 1
    ORDER BY AVG(r.rating) DESC, COUNT(r.id) DESC
    LIMIT 6
  `).all();

  const movies = db.prepare(`
    SELECT m.*,
      AVG(r.rating) AS avg_rating,
      COUNT(r.id)   AS review_count
    FROM movies m
    JOIN reviews r ON r.item_id = m.id AND r.item_type = 'movie'
    GROUP BY m.id
    HAVING COUNT(r.id) >= 1
    ORDER BY AVG(r.rating) DESC, COUNT(r.id) DESC
    LIMIT 6
  `).all();

  // Also include top by progress completions if no reviews yet
  const topByCompletion = db.prepare(`
    SELECT item_type, item_id, COUNT(*) as cnt
    FROM progress
    WHERE status = 'completed'
    GROUP BY item_type, item_id
    ORDER BY cnt DESC
    LIMIT 12
  `).all() as Array<{ item_type: string; item_id: number; cnt: number }>;

  res.json({ books, movies, top_completed: topByCompletion });
});

export default router;
