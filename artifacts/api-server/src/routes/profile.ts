import { Router } from "express";
import db from "../lib/db";
import { requireAuth } from "../middleware/auth";

const router = Router();

router.get("/profile", requireAuth, (req, res) => {
  const userId = req.auth!.userId;

  const user = db.prepare(
    "SELECT id, username, email, created_at FROM users WHERE id = ?"
  ).get(userId) as { id: number; username: string; email: string; created_at: string } | undefined;

  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  const progressStats = db.prepare(`
    SELECT item_type, status, COUNT(*) as count
    FROM progress WHERE user_id = ?
    GROUP BY item_type, status
  `).all(userId) as Array<{ item_type: string; status: string; count: number }>;

  const stats = {
    books_want_to: 0, books_in_progress: 0, books_completed: 0,
    movies_want_to: 0, movies_in_progress: 0, movies_completed: 0,
    total_saved: 0, total_reviews: 0,
  };
  for (const row of progressStats) {
    const key = `${row.item_type}s_${row.status}` as keyof typeof stats;
    if (key in stats) stats[key] = row.count;
  }
  stats.total_saved = (db.prepare(
    "SELECT COUNT(*) as c FROM library WHERE user_id = ?"
  ).get(userId) as { c: number }).c;
  stats.total_reviews = (db.prepare(
    "SELECT COUNT(*) as c FROM reviews WHERE user_id = ?"
  ).get(userId) as { c: number }).c;

  // Favorite genres from progress + library, weighted by completed > in_progress > want_to > saved
  const genreRows = db.prepare(`
    SELECT genre, item_type, COUNT(*) as cnt FROM (
      SELECT b.genre, 'book' as item_type FROM progress p JOIN books b ON p.item_id = b.id WHERE p.user_id = ? AND p.item_type = 'book'
      UNION ALL
      SELECT m.genre, 'movie' as item_type FROM progress p JOIN movies m ON p.item_id = m.id WHERE p.user_id = ? AND p.item_type = 'movie'
      UNION ALL
      SELECT b.genre, 'book' as item_type FROM library l JOIN books b ON l.item_id = b.id WHERE l.user_id = ? AND l.item_type = 'book'
      UNION ALL
      SELECT m.genre, 'movie' as item_type FROM library l JOIN movies m ON l.item_id = m.id WHERE l.user_id = ? AND l.item_type = 'movie'
    )
    GROUP BY genre, item_type ORDER BY cnt DESC LIMIT 8
  `).all(userId, userId, userId, userId) as Array<{ genre: string; item_type: string; cnt: number }>;

  // Recent activity: last 15 events across progress, reviews, library
  const activity = db.prepare(`
    SELECT * FROM (
      SELECT 'progress' as kind,
        CASE p.item_type WHEN 'book' THEN b.title ELSE m.title END as title,
        p.item_type,
        CASE p.status WHEN 'want_to' THEN 'Want to ' || CASE p.item_type WHEN 'book' THEN 'read' ELSE 'watch' END
          WHEN 'in_progress' THEN CASE p.item_type WHEN 'book' THEN 'Reading' ELSE 'Watching' END
          WHEN 'completed' THEN CASE p.item_type WHEN 'book' THEN 'Finished reading' ELSE 'Finished watching' END
          ELSE p.status END as detail,
        p.updated_at as at
      FROM progress p
      LEFT JOIN books b ON p.item_type = 'book' AND p.item_id = b.id
      LEFT JOIN movies m ON p.item_type = 'movie' AND p.item_id = m.id
      WHERE p.user_id = ?
      UNION ALL
      SELECT 'review' as kind,
        CASE r.item_type WHEN 'book' THEN b.title ELSE m.title END as title,
        r.item_type,
        'Rated ' || r.rating || '/5' || CASE WHEN r.review_text != '' THEN ' · "' || SUBSTR(r.review_text, 1, 40) || '"' ELSE '' END as detail,
        r.created_at as at
      FROM reviews r
      LEFT JOIN books b ON r.item_type = 'book' AND r.item_id = b.id
      LEFT JOIN movies m ON r.item_type = 'movie' AND r.item_id = m.id
      WHERE r.user_id = ?
      UNION ALL
      SELECT 'save' as kind,
        CASE l.item_type WHEN 'book' THEN b.title ELSE m.title END as title,
        l.item_type,
        'Saved to library' as detail,
        l.saved_at as at
      FROM library l
      LEFT JOIN books b ON l.item_type = 'book' AND l.item_id = b.id
      LEFT JOIN movies m ON l.item_type = 'movie' AND l.item_id = m.id
      WHERE l.user_id = ?
    )
    ORDER BY at DESC LIMIT 15
  `).all(userId, userId, userId) as Array<{ kind: string; title: string; item_type: string; detail: string; at: string }>;

  res.json({ user, stats, favorite_genres: genreRows, recent_activity: activity });
});

export default router;
