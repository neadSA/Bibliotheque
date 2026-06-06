import { Router } from "express";
import db from "../lib/db";

const router = Router();

router.get("/search", (req, res) => {
  const q = (req.query["q"] as string | undefined)?.trim() ?? "";
  const type = (req.query["type"] as string | undefined) ?? "all";

  if (!q) {
    res.status(400).json({ error: "Query parameter 'q' is required" });
    return;
  }

  const pattern = `%${q}%`;
  let books: unknown[] = [];
  let movies: unknown[] = [];

  if (type === "all" || type === "books") {
    books = db
      .prepare(
        `SELECT * FROM books
         WHERE title LIKE ? OR author LIKE ? OR genre LIKE ? OR description LIKE ?
         ORDER BY title ASC`
      )
      .all(pattern, pattern, pattern, pattern);
  }

  if (type === "all" || type === "movies") {
    movies = db
      .prepare(
        `SELECT * FROM movies
         WHERE title LIKE ? OR director LIKE ? OR genre LIKE ? OR description LIKE ?
         ORDER BY title ASC`
      )
      .all(pattern, pattern, pattern, pattern);
  }

  res.json({
    query: q,
    type,
    results: { books, movies },
    total: (books as unknown[]).length + (movies as unknown[]).length,
  });
});

export default router;
