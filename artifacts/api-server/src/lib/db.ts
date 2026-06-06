import Database from "better-sqlite3";
import path from "node:path";
import { logger } from "./logger";

const DB_PATH = path.resolve(process.cwd(), "bibliotheque.db");

const db = new Database(DB_PATH);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    genre TEXT NOT NULL,
    year INTEGER NOT NULL,
    description TEXT,
    cover_color TEXT NOT NULL DEFAULT '#4f46e5',
    cover_url TEXT
  );

  CREATE TABLE IF NOT EXISTS movies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    director TEXT NOT NULL,
    genre TEXT NOT NULL,
    year INTEGER NOT NULL,
    description TEXT,
    cover_color TEXT NOT NULL DEFAULT '#7c3aed',
    cover_url TEXT
  );

  CREATE TABLE IF NOT EXISTS library (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_id INTEGER NOT NULL,
    item_type TEXT NOT NULL CHECK(item_type IN ('book','movie')),
    saved_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_id, item_id, item_type)
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_id INTEGER NOT NULL,
    item_type TEXT NOT NULL CHECK(item_type IN ('book','movie')),
    rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
    review_text TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_id, item_id, item_type)
  );

  CREATE TABLE IF NOT EXISTS progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_id INTEGER NOT NULL,
    item_type TEXT NOT NULL CHECK(item_type IN ('book','movie')),
    status TEXT NOT NULL CHECK(status IN ('want_to','in_progress','completed')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_id, item_id, item_type)
  );
`);

// Migrate: add cover_url columns to existing tables if not present
for (const sql of [
  "ALTER TABLE books ADD COLUMN cover_url TEXT",
  "ALTER TABLE movies ADD COLUMN cover_url TEXT",
]) {
  try { db.exec(sql); } catch { /* column already exists */ }
}

const bookCount = (db.prepare("SELECT COUNT(*) as c FROM books").get() as { c: number }).c;
if (bookCount === 0) {
  const insertBook = db.prepare(
    "INSERT INTO books (title, author, genre, year, description, cover_color) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const books: [string, string, string, number, string, string][] = [
    ["The Great Gatsby", "F. Scott Fitzgerald", "Classic Fiction", 1925, "A novel about the American dream and the Roaring Twenties.", "#e11d48"],
    ["To Kill a Mockingbird", "Harper Lee", "Classic Fiction", 1960, "A coming-of-age story set in the American South during the 1930s.", "#0891b2"],
    ["1984", "George Orwell", "Dystopian Fiction", 1949, "A dystopian novel about a totalitarian society and surveillance state.", "#16a34a"],
    ["Dune", "Frank Herbert", "Science Fiction", 1965, "An epic science fiction saga set on the desert planet Arrakis.", "#d97706"],
    ["The Hitchhiker's Guide to the Galaxy", "Douglas Adams", "Science Fiction", 1979, "A comedic science fiction series following Arthur Dent across the universe.", "#7c3aed"],
    ["Pride and Prejudice", "Jane Austen", "Romance", 1813, "A romantic novel about manners, upbringing, morality, and marriage.", "#db2777"],
    ["The Name of the Wind", "Patrick Rothfuss", "Fantasy", 2007, "The tale of a legendary figure's rise from humble origins.", "#2563eb"],
    ["Neuromancer", "William Gibson", "Cyberpunk", 1984, "A seminal cyberpunk novel about hackers and artificial intelligence.", "#059669"],
    ["The Road", "Cormac McCarthy", "Post-Apocalyptic", 2006, "A father and son journey through a post-apocalyptic America.", "#6b7280"],
    ["Sapiens", "Yuval Noah Harari", "Non-Fiction", 2011, "A brief history of humankind from prehistoric times to the modern era.", "#b45309"],
    ["The Alchemist", "Paulo Coelho", "Philosophical Fiction", 1988, "A philosophical novel about a young Andalusian shepherd's journey.", "#0f766e"],
    ["Brave New World", "Aldous Huxley", "Dystopian Fiction", 1932, "A dystopian novel set in a futuristic World State.", "#9333ea"],
  ];
  for (const book of books) insertBook.run(...book);
  logger.info("Seeded books table");
}

const movieCount = (db.prepare("SELECT COUNT(*) as c FROM movies").get() as { c: number }).c;
if (movieCount === 0) {
  const insertMovie = db.prepare(
    "INSERT INTO movies (title, director, genre, year, description, cover_color) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const movies: [string, string, string, number, string, string][] = [
    ["Inception", "Christopher Nolan", "Science Fiction", 2010, "A thief who steals corporate secrets through dream-sharing technology.", "#2563eb"],
    ["The Godfather", "Francis Ford Coppola", "Crime Drama", 1972, "The aging patriarch of an organized crime dynasty transfers control to his reluctant son.", "#6b7280"],
    ["Parasite", "Bong Joon-ho", "Thriller", 2019, "A dark comedy thriller about class discrimination and social inequality.", "#16a34a"],
    ["Blade Runner 2049", "Denis Villeneuve", "Science Fiction", 2017, "A new blade runner unearths a long-buried secret that threatens what's left of society.", "#0891b2"],
    ["Spirited Away", "Hayao Miyazaki", "Animation", 2001, "A young girl enters a fantastical spirit world while her parents undergo a mysterious transformation.", "#db2777"],
    ["Mad Max: Fury Road", "George Miller", "Action", 2015, "In a post-apocalyptic wasteland, a woman rebels against a tyrannical ruler.", "#d97706"],
    ["The Shawshank Redemption", "Frank Darabont", "Drama", 1994, "Two imprisoned men bond over years, finding solace and eventual redemption.", "#e11d48"],
    ["Interstellar", "Christopher Nolan", "Science Fiction", 2014, "A team of explorers travel through a wormhole in space to ensure humanity's survival.", "#7c3aed"],
    ["Get Out", "Jordan Peele", "Horror", 2017, "A young African-American man visits his white girlfriend's family estate and uncovers disturbing secrets.", "#059669"],
    ["Everything Everywhere All at Once", "Daniel Kwan & Daniel Scheinert", "Sci-Fi Comedy", 2022, "A middle-aged Chinese immigrant discovers she must connect with parallel-universe versions of herself.", "#b45309"],
    ["The Dark Knight", "Christopher Nolan", "Superhero", 2008, "Batman faces the Joker, a criminal mastermind who plunges Gotham into chaos.", "#374151"],
    ["Pulp Fiction", "Quentin Tarantino", "Crime", 1994, "The lives of two mob hitmen, a boxer, a gangster and his wife intertwine.", "#9333ea"],
  ];
  for (const movie of movies) insertMovie.run(...movie);
  logger.info("Seeded movies table");
}

export default db;
