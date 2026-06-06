import db from "./db";
import { logger } from "./logger";

const TMDB_KEY = process.env["TMDB_API_KEY"];

async function fetchBookCoverUrl(title: string, author: string): Promise<string | null> {
  try {
    const q = encodeURIComponent(title);
    const a = encodeURIComponent(author);
    const url = `https://openlibrary.org/search.json?title=${q}&author=${a}&limit=1&fields=cover_i`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const data = await res.json() as { docs?: Array<{ cover_i?: number }> };
    const coverId = data.docs?.[0]?.cover_i;
    if (!coverId) return null;
    return `https://covers.openlibrary.org/b/id/${coverId}-M.jpg`;
  } catch {
    return null;
  }
}

async function fetchMovieCoverUrl(title: string, year: number): Promise<string | null> {
  if (!TMDB_KEY) return null;
  try {
    const q = encodeURIComponent(title);
    const url = `https://api.themoviedb.org/3/search/movie?api_key=${TMDB_KEY}&query=${q}&year=${year}&limit=1`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const data = await res.json() as { results?: Array<{ poster_path?: string }> };
    const poster = data.results?.[0]?.poster_path;
    if (!poster) return null;
    return `https://image.tmdb.org/t/p/w300${poster}`;
  } catch {
    return null;
  }
}

export async function loadCovers(): Promise<void> {
  const books = db.prepare("SELECT id, title, author FROM books WHERE cover_url IS NULL").all() as Array<{ id: number; title: string; author: string }>;
  const movies = db.prepare("SELECT id, title, year FROM movies WHERE cover_url IS NULL").all() as Array<{ id: number; title: string; year: number }>;

  const updateBook = db.prepare("UPDATE books SET cover_url = ? WHERE id = ?");
  const updateMovie = db.prepare("UPDATE movies SET cover_url = ? WHERE id = ?");

  for (const book of books) {
    const url = await fetchBookCoverUrl(book.title, book.author);
    if (url) {
      updateBook.run(url, book.id);
      logger.debug({ title: book.title, url }, "Fetched book cover");
    }
  }

  if (TMDB_KEY) {
    for (const movie of movies) {
      const url = await fetchMovieCoverUrl(movie.title, movie.year);
      if (url) {
        updateMovie.run(url, movie.id);
        logger.debug({ title: movie.title, url }, "Fetched movie cover");
      }
    }
  } else {
    logger.info("TMDB_API_KEY not set — movie covers will use coloured placeholders");
  }

  logger.info({ books: books.length, movies: movies.length }, "Cover fetch complete");
}
