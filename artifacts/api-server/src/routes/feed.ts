import { Router } from "express";
import db from "../lib/db";
import { optionalAuth } from "../middleware/auth";

const router = Router();

router.get("/feed", optionalAuth, (req, res) => {
  const limit = Math.min(Number(req.query["limit"] ?? 40), 80);

  const rows = db.prepare(`
    SELECT * FROM (
      SELECT 'review' AS kind,
        u.username,
        r.item_type,
        CASE r.item_type WHEN 'book' THEN b.title ELSE m.title END AS title,
        CASE r.item_type WHEN 'book' THEN b.cover_color ELSE m.cover_color END AS cover_color,
        CASE r.item_type WHEN 'book' THEN b.cover_url ELSE m.cover_url END AS cover_url,
        CASE r.item_type WHEN 'book' THEN b.genre ELSE m.genre END AS genre,
        r.item_id,
        r.rating AS rating,
        SUBSTR(r.review_text, 1, 120) AS detail,
        r.created_at AS at
      FROM reviews r
      JOIN users u ON r.user_id = u.id
      LEFT JOIN books b ON r.item_type = 'book' AND r.item_id = b.id
      LEFT JOIN movies m ON r.item_type = 'movie' AND r.item_id = m.id

      UNION ALL

      SELECT 'progress' AS kind,
        u.username,
        p.item_type,
        CASE p.item_type WHEN 'book' THEN b.title ELSE m.title END AS title,
        CASE p.item_type WHEN 'book' THEN b.cover_color ELSE m.cover_color END AS cover_color,
        CASE p.item_type WHEN 'book' THEN b.cover_url ELSE m.cover_url END AS cover_url,
        CASE p.item_type WHEN 'book' THEN b.genre ELSE m.genre END AS genre,
        p.item_id,
        NULL AS rating,
        CASE p.status
          WHEN 'completed' THEN CASE p.item_type WHEN 'book' THEN 'Finished reading' ELSE 'Finished watching' END
          WHEN 'in_progress' THEN CASE p.item_type WHEN 'book' THEN 'Currently reading' ELSE 'Currently watching' END
          WHEN 'want_to' THEN CASE p.item_type WHEN 'book' THEN 'Wants to read' ELSE 'Wants to watch' END
        END AS detail,
        p.updated_at AS at
      FROM progress p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN books b ON p.item_type = 'book' AND p.item_id = b.id
      LEFT JOIN movies m ON p.item_type = 'movie' AND p.item_id = m.id
    )
    ORDER BY at DESC
    LIMIT ?
  `).all(limit);

  res.json({ events: rows });
});

export default router;
