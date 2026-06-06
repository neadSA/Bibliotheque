import { Router } from "express";
import db from "../lib/db";

const router = Router();

router.get("/books", (_req, res) => {
  const books = db.prepare("SELECT * FROM books ORDER BY title ASC").all();
  res.json({ books, total: books.length });
});

router.get("/books/:id", (req, res) => {
  const book = db.prepare("SELECT * FROM books WHERE id = ?").get(req.params["id"]);
  if (!book) {
    res.status(404).json({ error: "Book not found" });
    return;
  }
  res.json(book);
});

export default router;
