import { Router } from "express";
import db from "../lib/db";

const router = Router();

router.get("/movies", (_req, res) => {
  const movies = db.prepare("SELECT * FROM movies ORDER BY title ASC").all();
  res.json({ movies, total: movies.length });
});

router.get("/movies/:id", (req, res) => {
  const movie = db.prepare("SELECT * FROM movies WHERE id = ?").get(req.params["id"]);
  if (!movie) {
    res.status(404).json({ error: "Movie not found" });
    return;
  }
  res.json(movie);
});

export default router;
