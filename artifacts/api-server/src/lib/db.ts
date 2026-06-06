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
    // Classic Fiction
    ["The Great Gatsby", "F. Scott Fitzgerald", "Classic Fiction", 1925, "A novel about the American dream and the decadence of the Jazz Age.", "#e11d48"],
    ["To Kill a Mockingbird", "Harper Lee", "Classic Fiction", 1960, "A coming-of-age story set in the American South during the 1930s.", "#0891b2"],
    ["Pride and Prejudice", "Jane Austen", "Classic Fiction", 1813, "A romantic novel about manners, upbringing, morality, and marriage in Regency England.", "#db2777"],
    ["Jane Eyre", "Charlotte Brontë", "Classic Fiction", 1847, "An orphaned girl's journey to self-discovery and love in Victorian England.", "#9333ea"],
    ["Anna Karenina", "Leo Tolstoy", "Classic Fiction", 1878, "A complex tale of love, jealousy, and moral conflict in Imperial Russia.", "#b45309"],
    ["Crime and Punishment", "Fyodor Dostoevsky", "Classic Fiction", 1866, "A psychological drama about a student who commits a murder and struggles with guilt.", "#6b7280"],
    ["Wuthering Heights", "Emily Brontë", "Classic Fiction", 1847, "A dark tale of passionate love and revenge on the Yorkshire moors.", "#0f766e"],
    ["Moby Dick", "Herman Melville", "Classic Fiction", 1851, "Captain Ahab's obsessive quest to hunt the white sperm whale.", "#1d4ed8"],
    // Dystopian / Sci-Fi
    ["1984", "George Orwell", "Dystopian Fiction", 1949, "A dystopian novel about a totalitarian society and the all-seeing surveillance state.", "#16a34a"],
    ["Brave New World", "Aldous Huxley", "Dystopian Fiction", 1932, "A dystopian novel set in a future World State of engineered happiness.", "#9333ea"],
    ["Dune", "Frank Herbert", "Science Fiction", 1965, "An epic saga set on the desert planet Arrakis, home of the spice melange.", "#d97706"],
    ["The Hitchhiker's Guide to the Galaxy", "Douglas Adams", "Science Fiction", 1979, "A comedic series following Arthur Dent's absurd adventures across the universe.", "#7c3aed"],
    ["Neuromancer", "William Gibson", "Cyberpunk", 1984, "A seminal cyberpunk novel about hackers and artificial intelligence.", "#059669"],
    ["Ender's Game", "Orson Scott Card", "Science Fiction", 1985, "A gifted child is trained to command Earth's fleet against an alien invasion.", "#0891b2"],
    ["The Martian", "Andy Weir", "Science Fiction", 2011, "An astronaut stranded on Mars must use science and wit to survive.", "#e11d48"],
    ["Project Hail Mary", "Andy Weir", "Science Fiction", 2021, "A lone astronaut wakes up far from Earth and must save humanity.", "#2563eb"],
    ["Fahrenheit 451", "Ray Bradbury", "Dystopian Fiction", 1953, "In a future where books are banned, a fireman begins to question the system.", "#dc2626"],
    ["The Left Hand of Darkness", "Ursula K. Le Guin", "Science Fiction", 1969, "A human envoy navigates the complex society of a planet without fixed gender.", "#7c3aed"],
    // Fantasy
    ["The Name of the Wind", "Patrick Rothfuss", "Fantasy", 2007, "The tale of a legendary figure's rise from humble origins to greatness.", "#2563eb"],
    ["The Way of Kings", "Brandon Sanderson", "Fantasy", 2010, "An epic fantasy set in the world of Roshar, torn apart by mysterious storms.", "#0f766e"],
    ["A Game of Thrones", "George R.R. Martin", "Fantasy", 1996, "Noble houses vie for control of the Iron Throne in a brutal medieval fantasy world.", "#6b7280"],
    ["The Hobbit", "J.R.R. Tolkien", "Fantasy", 1937, "A homebody hobbit is swept into an epic quest to reclaim a dwarf kingdom.", "#16a34a"],
    ["The Fellowship of the Ring", "J.R.R. Tolkien", "Fantasy", 1954, "A young hobbit inherits a powerful ring and embarks on a dangerous quest.", "#d97706"],
    ["American Gods", "Neil Gaiman", "Fantasy", 2001, "A war is brewing between old gods brought to America and new gods of modern life.", "#374151"],
    ["The Night Circus", "Erin Morgenstern", "Fantasy", 2011, "Two young magicians compete in an elaborate magical circus that exists only at night.", "#1e1b4b"],
    // Non-Fiction
    ["Sapiens", "Yuval Noah Harari", "Non-Fiction", 2011, "A brief history of humankind from prehistoric times to the modern era.", "#b45309"],
    ["Thinking, Fast and Slow", "Daniel Kahneman", "Non-Fiction", 2011, "Explores the two systems that drive the way we think: fast, intuitive and slow, deliberate.", "#0891b2"],
    ["Educated", "Tara Westover", "Non-Fiction", 2018, "A memoir about a woman who grows up in a survivalist family and educates herself.", "#16a34a"],
    ["The Immortal Life of Henrietta Lacks", "Rebecca Skloot", "Non-Fiction", 2010, "The story of cells taken from a poor Black woman that became one of the most important tools in medicine.", "#db2777"],
    ["Born a Crime", "Trevor Noah", "Non-Fiction", 2016, "The comedian's memoir about growing up in apartheid South Africa.", "#7c3aed"],
    // Thriller / Mystery
    ["Gone Girl", "Gillian Flynn", "Thriller", 2012, "On their fifth wedding anniversary, Nick Dunne's wife Amy disappears.", "#374151"],
    ["The Girl with the Dragon Tattoo", "Stieg Larsson", "Thriller", 2005, "A journalist investigates a decades-old disappearance with a brilliant but troubled hacker.", "#111827"],
    ["Big Little Lies", "Liane Moriarty", "Thriller", 2014, "Three women's lives unravel in a tale of love and lies set in a picturesque Australian town.", "#db2777"],
    ["In the Woods", "Tana French", "Mystery", 2007, "A Dublin detective investigates a murder that echoes his own childhood trauma.", "#15803d"],
    ["And Then There Were None", "Agatha Christie", "Mystery", 1939, "Ten strangers are lured to an island and begin to be murdered one by one.", "#92400e"],
    // Romance / Literary
    ["The Alchemist", "Paulo Coelho", "Philosophical Fiction", 1988, "A young Andalusian shepherd journeys toward his personal legend.", "#0f766e"],
    ["Normal People", "Sally Rooney", "Literary Fiction", 2018, "A complex relationship between two young people from the west of Ireland.", "#e11d48"],
    ["The Kite Runner", "Khaled Hosseini", "Literary Fiction", 2003, "A story of friendship, betrayal, and redemption set against Afghanistan's history.", "#b45309"],
    ["Pachinko", "Min Jin Lee", "Literary Fiction", 2017, "An epic saga of a Korean family spanning four generations in Japan.", "#0891b2"],
    ["The Road", "Cormac McCarthy", "Post-Apocalyptic", 2006, "A father and son journey through a post-apocalyptic America stripped of all life.", "#6b7280"],
    // Horror
    ["The Shining", "Stephen King", "Horror", 1977, "A writer becomes the winter caretaker of an isolated hotel with a dark history.", "#dc2626"],
    ["Dracula", "Bram Stoker", "Horror", 1897, "The definitive vampire tale: Count Dracula attempts to move from Transylvania to England.", "#374151"],
    ["Mexican Gothic", "Silvia Moreno-Garcia", "Horror", 2020, "A socialite investigates a crumbling mansion in 1950s Mexico oozing with menace.", "#15803d"],
    // Historical
    ["All the Light We Cannot See", "Anthony Doerr", "Historical Fiction", 2014, "A blind French girl and a German boy's paths collide in occupied France during WWII.", "#0891b2"],
    ["The Name of the Rose", "Umberto Eco", "Historical Fiction", 1980, "A monk investigates a series of mysterious deaths in a medieval Italian monastery.", "#92400e"],
    ["Lincoln in the Bardo", "George Saunders", "Historical Fiction", 2017, "A night in a Washington graveyard following the death of Lincoln's young son.", "#374151"],
    // Contemporary
    ["A Little Life", "Hanya Yanagihara", "Literary Fiction", 2015, "Four college friends navigate life in New York over several decades.", "#2563eb"],
    ["Tomorrow, and Tomorrow, and Tomorrow", "Gabrielle Zevin", "Literary Fiction", 2022, "A story about friendship, love, and video games spanning thirty years.", "#16a34a"],
    ["Demon Copperhead", "Barbara Kingsolver", "Literary Fiction", 2022, "A modern retelling of David Copperfield set in the Appalachian opioid crisis.", "#e11d48"],
    ["The Thursday Murder Club", "Richard Osman", "Mystery", 2020, "Four retirees investigate cold cases — until a real murder lands on their doorstep.", "#0891b2"],
    ["Piranesi", "Susanna Clarke", "Fantasy", 2020, "A man lives in a house of infinite halls and tides, slowly uncovering the truth.", "#7c3aed"],
  ];
  for (const book of books) insertBook.run(...book);
  logger.info({ count: books.length }, "Seeded books table");
} else if (bookCount < 40) {
  // Expand existing catalog
  const insertBook = db.prepare(
    "INSERT OR IGNORE INTO books (title, author, genre, year, description, cover_color) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const extra: [string, string, string, number, string, string][] = [
    ["Ender's Game", "Orson Scott Card", "Science Fiction", 1985, "A gifted child is trained to command Earth's fleet against an alien invasion.", "#0891b2"],
    ["The Martian", "Andy Weir", "Science Fiction", 2011, "An astronaut stranded on Mars must use science and wit to survive.", "#e11d48"],
    ["Project Hail Mary", "Andy Weir", "Science Fiction", 2021, "A lone astronaut wakes up far from Earth and must save humanity.", "#2563eb"],
    ["Fahrenheit 451", "Ray Bradbury", "Dystopian Fiction", 1953, "In a future where books are banned, a fireman begins to question the system.", "#dc2626"],
    ["The Way of Kings", "Brandon Sanderson", "Fantasy", 2010, "An epic fantasy set in the world of Roshar, torn apart by mysterious storms.", "#0f766e"],
    ["A Game of Thrones", "George R.R. Martin", "Fantasy", 1996, "Noble houses vie for control of the Iron Throne in a brutal medieval fantasy world.", "#6b7280"],
    ["The Hobbit", "J.R.R. Tolkien", "Fantasy", 1937, "A homebody hobbit is swept into an epic quest to reclaim a dwarf kingdom.", "#16a34a"],
    ["The Fellowship of the Ring", "J.R.R. Tolkien", "Fantasy", 1954, "A young hobbit inherits a powerful ring and embarks on a dangerous quest.", "#d97706"],
    ["American Gods", "Neil Gaiman", "Fantasy", 2001, "A war is brewing between old gods and new gods of modern life.", "#374151"],
    ["Thinking, Fast and Slow", "Daniel Kahneman", "Non-Fiction", 2011, "Explores the two systems that drive the way we think.", "#0891b2"],
    ["Educated", "Tara Westover", "Non-Fiction", 2018, "A memoir about a woman who grows up in a survivalist family and educates herself.", "#16a34a"],
    ["Born a Crime", "Trevor Noah", "Non-Fiction", 2016, "The comedian's memoir about growing up in apartheid South Africa.", "#7c3aed"],
    ["Gone Girl", "Gillian Flynn", "Thriller", 2012, "On their fifth wedding anniversary, Nick Dunne's wife Amy disappears.", "#374151"],
    ["The Girl with the Dragon Tattoo", "Stieg Larsson", "Thriller", 2005, "A journalist investigates a decades-old disappearance with a brilliant hacker.", "#111827"],
    ["Normal People", "Sally Rooney", "Literary Fiction", 2018, "A complex relationship between two young people from the west of Ireland.", "#e11d48"],
    ["The Kite Runner", "Khaled Hosseini", "Literary Fiction", 2003, "A story of friendship, betrayal, and redemption set against Afghanistan's history.", "#b45309"],
    ["Pachinko", "Min Jin Lee", "Literary Fiction", 2017, "An epic saga of a Korean family spanning four generations in Japan.", "#0891b2"],
    ["The Shining", "Stephen King", "Horror", 1977, "A writer becomes the winter caretaker of an isolated hotel with a dark history.", "#dc2626"],
    ["Dracula", "Bram Stoker", "Horror", 1897, "The definitive vampire tale: Count Dracula attempts to move to England.", "#374151"],
    ["All the Light We Cannot See", "Anthony Doerr", "Historical Fiction", 2014, "A blind French girl and a German boy's paths collide in occupied France during WWII.", "#0891b2"],
    ["A Little Life", "Hanya Yanagihara", "Literary Fiction", 2015, "Four college friends navigate life in New York over several decades.", "#2563eb"],
    ["Tomorrow, and Tomorrow, and Tomorrow", "Gabrielle Zevin", "Literary Fiction", 2022, "A story about friendship, love, and video games spanning thirty years.", "#16a34a"],
    ["Piranesi", "Susanna Clarke", "Fantasy", 2020, "A man lives in a house of infinite halls and tides, slowly uncovering the truth.", "#7c3aed"],
    ["Mexican Gothic", "Silvia Moreno-Garcia", "Horror", 2020, "A socialite investigates a crumbling mansion in 1950s Mexico.", "#15803d"],
    ["The Thursday Murder Club", "Richard Osman", "Mystery", 2020, "Four retirees investigate cold cases — until a real murder lands on their doorstep.", "#0891b2"],
    ["Jane Eyre", "Charlotte Brontë", "Classic Fiction", 1847, "An orphaned girl's journey to self-discovery and love in Victorian England.", "#9333ea"],
    ["Anna Karenina", "Leo Tolstoy", "Classic Fiction", 1878, "A complex tale of love, jealousy, and moral conflict in Imperial Russia.", "#b45309"],
    ["Crime and Punishment", "Fyodor Dostoevsky", "Classic Fiction", 1866, "A psychological drama about a student who commits a murder and struggles with guilt.", "#6b7280"],
    ["Moby Dick", "Herman Melville", "Classic Fiction", 1851, "Captain Ahab's obsessive quest to hunt the white sperm whale.", "#1d4ed8"],
    ["The Left Hand of Darkness", "Ursula K. Le Guin", "Science Fiction", 1969, "A human envoy navigates the complex society of a genderless planet.", "#7c3aed"],
    ["The Night Circus", "Erin Morgenstern", "Fantasy", 2011, "Two young magicians compete in an elaborate magical circus.", "#1e1b4b"],
    ["Big Little Lies", "Liane Moriarty", "Thriller", 2014, "Three women's lives unravel in a tale of love and lies.", "#db2777"],
    ["In the Woods", "Tana French", "Mystery", 2007, "A Dublin detective investigates a murder that echoes his own childhood trauma.", "#15803d"],
    ["And Then There Were None", "Agatha Christie", "Mystery", 1939, "Ten strangers are lured to an island and begin to be murdered one by one.", "#92400e"],
    ["The Immortal Life of Henrietta Lacks", "Rebecca Skloot", "Non-Fiction", 2010, "The story of cells taken from a poor Black woman that changed medicine forever.", "#db2777"],
    ["Wuthering Heights", "Emily Brontë", "Classic Fiction", 1847, "A dark tale of passionate love and revenge on the Yorkshire moors.", "#0f766e"],
    ["Demon Copperhead", "Barbara Kingsolver", "Literary Fiction", 2022, "A modern retelling of David Copperfield set in the Appalachian opioid crisis.", "#e11d48"],
    ["Lincoln in the Bardo", "George Saunders", "Historical Fiction", 2017, "A night in a Washington graveyard following the death of Lincoln's young son.", "#374151"],
    ["The Name of the Rose", "Umberto Eco", "Historical Fiction", 1980, "A monk investigates mysterious deaths in a medieval Italian monastery.", "#92400e"],
  ];
  for (const book of extra) insertBook.run(...book);
  logger.info({ added: extra.length }, "Expanded books catalog");
}

const movieCount = (db.prepare("SELECT COUNT(*) as c FROM movies").get() as { c: number }).c;
if (movieCount === 0) {
  const insertMovie = db.prepare(
    "INSERT INTO movies (title, director, genre, year, description, cover_color) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const movies: [string, string, string, number, string, string][] = [
    // Science Fiction
    ["Inception", "Christopher Nolan", "Science Fiction", 2010, "A thief who steals corporate secrets through dream-sharing technology is given a task to plant an idea.", "#2563eb"],
    ["Blade Runner 2049", "Denis Villeneuve", "Science Fiction", 2017, "A new blade runner unearths a long-buried secret that threatens society's last order.", "#0891b2"],
    ["Interstellar", "Christopher Nolan", "Science Fiction", 2014, "A team of explorers travel through a wormhole in space to ensure humanity's survival.", "#7c3aed"],
    ["The Matrix", "The Wachowskis", "Science Fiction", 1999, "A computer hacker discovers the reality he lives in is a simulated world controlled by machines.", "#16a34a"],
    ["Arrival", "Denis Villeneuve", "Science Fiction", 2016, "A linguist is recruited to communicate with alien life forms who arrive on Earth.", "#374151"],
    ["Ex Machina", "Alex Garland", "Science Fiction", 2014, "A programmer is invited to administer the Turing test to an AI with a human-like appearance.", "#111827"],
    ["2001: A Space Odyssey", "Stanley Kubrick", "Science Fiction", 1968, "After discovering a mysterious artifact, humanity embarks on a space expedition.", "#0f172a"],
    ["Moon", "Duncan Jones", "Science Fiction", 2009, "An astronaut nearing the end of his contract on the Moon makes a disturbing discovery.", "#475569"],
    ["Her", "Spike Jonze", "Science Fiction", 2013, "A lonely writer falls in love with an operating system designed to meet his every need.", "#e11d48"],
    ["Annihilation", "Alex Garland", "Science Fiction", 2018, "A biologist signs up for a dangerous expedition into a mysterious zone where the laws of nature don't apply.", "#15803d"],
    // Drama
    ["The Godfather", "Francis Ford Coppola", "Crime Drama", 1972, "The aging patriarch of an organized crime dynasty transfers control to his reluctant son.", "#6b7280"],
    ["The Shawshank Redemption", "Frank Darabont", "Drama", 1994, "Two imprisoned men bond over years, finding solace and eventual redemption through acts of decency.", "#e11d48"],
    ["Parasite", "Bong Joon-ho", "Thriller", 2019, "A dark comedy thriller about class discrimination and social inequality in South Korea.", "#16a34a"],
    ["Whiplash", "Damien Chazelle", "Drama", 2014, "A promising young drummer enrolls in a cut-throat music conservatory where the ruthless instructor will stop at nothing.", "#92400e"],
    ["Marriage Story", "Noah Baumbach", "Drama", 2019, "A stage director and an actress struggle through a difficult, coast-to-coast divorce.", "#0891b2"],
    ["Moonlight", "Barry Jenkins", "Drama", 2016, "A young African-American man grapples with his identity and sexuality over three defining chapters of his life.", "#1d4ed8"],
    ["Roma", "Alfonso Cuarón", "Drama", 2018, "A year in the life of a middle-class family's housekeeper in 1970s Mexico City.", "#374151"],
    ["The Favourite", "Yorgos Lanthimos", "Historical Drama", 2018, "In early 18th century England, a new servant arrives and finds herself becoming a pawn in a court power struggle.", "#b45309"],
    // Action / Adventure
    ["Mad Max: Fury Road", "George Miller", "Action", 2015, "In a post-apocalyptic wasteland, a woman rebels against a tyrannical ruler in a high-octane chase.", "#d97706"],
    ["John Wick", "Chad Stahelski", "Action", 2014, "An ex-hitman comes out of retirement to track down the gangsters that killed his dog.", "#374151"],
    ["Mission: Impossible – Fallout", "Christopher McQuarrie", "Action", 2018, "Ethan Hunt races against time after a mission goes wrong, as nuclear weapons fall into terrorist hands.", "#2563eb"],
    ["The Dark Knight", "Christopher Nolan", "Action", 2008, "Batman faces the Joker, a criminal mastermind who plunges Gotham City into anarchy.", "#111827"],
    // Animation
    ["Spirited Away", "Hayao Miyazaki", "Animation", 2001, "A young girl enters a fantastical spirit world while her parents undergo a mysterious transformation.", "#db2777"],
    ["Princess Mononoke", "Hayao Miyazaki", "Animation", 1997, "An epic tale of gods, demons, humans, and the struggle for the survival of both nature and civilization.", "#16a34a"],
    ["Spider-Man: Into the Spider-Verse", "Bob Persichetti et al.", "Animation", 2018, "Teen Miles Morales becomes Spider-Man and meets his counterparts from other dimensions.", "#9333ea"],
    ["WALL-E", "Andrew Stanton", "Animation", 2008, "A small waste-collecting robot falls in love and helps the last remnants of humanity return to Earth.", "#0891b2"],
    ["Soul", "Pete Docter", "Animation", 2020, "A jazz musician is transported to a fantastical place before life that helps humans find their spark.", "#d97706"],
    // Horror
    ["Get Out", "Jordan Peele", "Horror", 2017, "A young African-American man visits his white girlfriend's family and uncovers a disturbing secret.", "#059669"],
    ["Hereditary", "Ari Aster", "Horror", 2018, "After the family matriarch passes away, her family begins to unravel dark and sinister secrets.", "#374151"],
    ["The Witch", "Robert Eggers", "Horror", 2015, "A Puritan family encounters mounting forces of evil in the woods beyond their New England plantation.", "#374151"],
    ["Midsommar", "Ari Aster", "Horror", 2019, "A couple travels to Sweden for a midsummer festival that devolves into something terrifying.", "#fbbf24"],
    // Comedy
    ["Parasite", "Bong Joon-ho", "Thriller", 2019, "A dark comedy thriller about class discrimination and social inequality.", "#16a34a"],
    ["The Grand Budapest Hotel", "Wes Anderson", "Comedy", 2014, "A concierge and his lobby boy become embroiled in the theft of a priceless Renaissance painting.", "#e11d48"],
    ["Knives Out", "Rian Johnson", "Mystery", 2019, "A detective investigates the death of a patriarch of an eccentric wealthy family.", "#d97706"],
    ["Glass Onion", "Rian Johnson", "Mystery", 2022, "Detective Benoit Blanc travels to Greece to peel back the layers of a mystery.", "#fbbf24"],
    // Thriller
    ["Pulp Fiction", "Quentin Tarantino", "Crime", 1994, "The lives of two mob hitmen, a boxer, a gangster and his wife intertwine in tales of violence.", "#9333ea"],
    ["No Country for Old Men", "Coen Brothers", "Thriller", 2007, "Violence and mayhem ensue when a hunter stumbles upon a drug deal gone wrong.", "#6b7280"],
    ["Gone Girl", "David Fincher", "Thriller", 2014, "A man becomes the prime suspect in the disappearance of his wife on their fifth anniversary.", "#374151"],
    ["Nightcrawler", "Dan Gilroy", "Thriller", 2014, "A driven man will stop at nothing to climb the ladder of L.A.'s nighttime news industry.", "#1e1b4b"],
    // International
    ["Everything Everywhere All at Once", "Daniel Kwan & Daniel Scheinert", "Sci-Fi Comedy", 2022, "A middle-aged Chinese immigrant discovers she must connect with parallel-universe versions of herself.", "#b45309"],
    ["Oldboy", "Park Chan-wook", "Thriller", 2003, "After being imprisoned for 15 years without explanation, a man is released and seeks answers.", "#374151"],
    ["Pan's Labyrinth", "Guillermo del Toro", "Fantasy", 2006, "In post-Civil War Spain, a girl believes she is the reincarnation of a princess and explores a labyrinth.", "#7c3aed"],
    ["City of God", "Fernando Meirelles", "Crime Drama", 2002, "Two boys growing up in a violent neighbourhood in Rio de Janeiro take different paths in life.", "#b45309"],
    // Documentary
    ["Free Solo", "Jimmy Chin & Elizabeth Chai Vasarhelyi", "Documentary", 2018, "Rock climber Alex Honnold attempts to climb El Capitan without a rope.", "#0891b2"],
    ["13th", "Ava DuVernay", "Documentary", 2016, "An exploration of the intersection of race, justice, and mass incarceration in the United States.", "#374151"],
    // Recent
    ["Tár", "Todd Field", "Drama", 2022, "A renowned conductor faces personal and professional collapse in a #MeToo world.", "#0891b2"],
    ["The Banshees of Inisherin", "Martin McDonagh", "Drama", 2022, "On a remote Irish island, the sudden end of a friendship triggers consequences for a whole community.", "#16a34a"],
    ["Past Lives", "Celine Song", "Drama", 2023, "Two childhood sweethearts are reunited after twenty years apart, causing reverberations in the lives they've built.", "#db2777"],
    ["Dune: Part Two", "Denis Villeneuve", "Science Fiction", 2024, "Paul Atreides unites with the Fremen while on a warpath of revenge against the conspirators who destroyed his family.", "#d97706"],
    ["Poor Things", "Yorgos Lanthimos", "Fantasy", 2023, "The incredible tale of the fantastical evolution of Bella Baxter, brought back to life by an eccentric scientist.", "#7c3aed"],
    ["Oppenheimer", "Christopher Nolan", "Historical Drama", 2023, "The story of American scientist J. Robert Oppenheimer and his role in the development of the atomic bomb.", "#0f172a"],
  ];
  // Deduplicate before inserting
  const seen = new Set<string>();
  for (const movie of movies) {
    const key = movie[0].toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      insertMovie.run(...movie);
    }
  }
  logger.info("Seeded movies table");
} else if (movieCount < 40) {
  const insertMovie = db.prepare(
    "INSERT OR IGNORE INTO movies (title, director, genre, year, description, cover_color) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const extra: [string, string, string, number, string, string][] = [
    ["The Matrix", "The Wachowskis", "Science Fiction", 1999, "A hacker discovers his reality is a simulation controlled by machines.", "#16a34a"],
    ["Arrival", "Denis Villeneuve", "Science Fiction", 2016, "A linguist is recruited to communicate with alien life forms.", "#374151"],
    ["Ex Machina", "Alex Garland", "Science Fiction", 2014, "A programmer administers the Turing test to an eerily human AI.", "#111827"],
    ["2001: A Space Odyssey", "Stanley Kubrick", "Science Fiction", 1968, "After a mysterious artifact, humanity embarks on a space expedition.", "#0f172a"],
    ["Moon", "Duncan Jones", "Science Fiction", 2009, "An astronaut nearing the end of his Moon contract makes a disturbing discovery.", "#475569"],
    ["Her", "Spike Jonze", "Science Fiction", 2013, "A lonely writer falls in love with an AI operating system.", "#e11d48"],
    ["Annihilation", "Alex Garland", "Science Fiction", 2018, "A biologist explores a mysterious zone where the laws of nature don't apply.", "#15803d"],
    ["Whiplash", "Damien Chazelle", "Drama", 2014, "A promising drummer faces a ruthless instructor at a prestigious music conservatory.", "#92400e"],
    ["Marriage Story", "Noah Baumbach", "Drama", 2019, "A stage director and actress struggle through a difficult coast-to-coast divorce.", "#0891b2"],
    ["Moonlight", "Barry Jenkins", "Drama", 2016, "A young man grapples with his identity and sexuality across three chapters of life.", "#1d4ed8"],
    ["Roma", "Alfonso Cuarón", "Drama", 2018, "A year in the life of a middle-class family's housekeeper in 1970s Mexico City.", "#374151"],
    ["The Favourite", "Yorgos Lanthimos", "Historical Drama", 2018, "A new servant becomes a pawn in a court power struggle in 18th century England.", "#b45309"],
    ["John Wick", "Chad Stahelski", "Action", 2014, "An ex-hitman comes out of retirement to track down the gangsters that killed his dog.", "#374151"],
    ["Princess Mononoke", "Hayao Miyazaki", "Animation", 1997, "An epic tale of gods, demons, and the struggle between nature and civilization.", "#16a34a"],
    ["Spider-Man: Into the Spider-Verse", "Bob Persichetti et al.", "Animation", 2018, "Teen Miles Morales becomes Spider-Man and meets counterparts from other dimensions.", "#9333ea"],
    ["WALL-E", "Andrew Stanton", "Animation", 2008, "A small waste-collecting robot falls in love and helps humanity return to Earth.", "#0891b2"],
    ["Soul", "Pete Docter", "Animation", 2020, "A jazz musician is transported to a fantastical place that helps humans find their spark.", "#d97706"],
    ["Hereditary", "Ari Aster", "Horror", 2018, "After the family matriarch passes away, the family unravels dark and sinister secrets.", "#374151"],
    ["The Witch", "Robert Eggers", "Horror", 2015, "A Puritan family encounters forces of evil in New England woods.", "#374151"],
    ["Midsommar", "Ari Aster", "Horror", 2019, "A couple travels to Sweden for a midsummer festival that devolves into terror.", "#fbbf24"],
    ["The Grand Budapest Hotel", "Wes Anderson", "Comedy", 2014, "A concierge and lobby boy become embroiled in the theft of a Renaissance painting.", "#e11d48"],
    ["Knives Out", "Rian Johnson", "Mystery", 2019, "A detective investigates the death of a patriarch of an eccentric wealthy family.", "#d97706"],
    ["Glass Onion", "Rian Johnson", "Mystery", 2022, "Detective Benoit Blanc unpeels the layers of a mystery on a Greek island.", "#fbbf24"],
    ["No Country for Old Men", "Coen Brothers", "Thriller", 2007, "Violence ensues when a hunter stumbles upon a drug deal gone wrong.", "#6b7280"],
    ["Gone Girl", "David Fincher", "Thriller", 2014, "A man becomes the prime suspect in his wife's disappearance on their anniversary.", "#374151"],
    ["Nightcrawler", "Dan Gilroy", "Thriller", 2014, "A driven man will stop at nothing to climb L.A.'s nighttime news industry.", "#1e1b4b"],
    ["Oldboy", "Park Chan-wook", "Thriller", 2003, "After 15 years of mysterious imprisonment, a man is released and seeks answers.", "#374151"],
    ["Pan's Labyrinth", "Guillermo del Toro", "Fantasy", 2006, "In post-Civil War Spain, a girl explores a magical labyrinth.", "#7c3aed"],
    ["City of God", "Fernando Meirelles", "Crime Drama", 2002, "Two boys growing up in violent Rio de Janeiro take different life paths.", "#b45309"],
    ["Free Solo", "Jimmy Chin & Elizabeth Chai Vasarhelyi", "Documentary", 2018, "Rock climber Alex Honnold attempts to climb El Capitan without a rope.", "#0891b2"],
    ["13th", "Ava DuVernay", "Documentary", 2016, "An exploration of race, justice, and mass incarceration in the United States.", "#374151"],
    ["Tár", "Todd Field", "Drama", 2022, "A renowned conductor faces personal and professional collapse.", "#0891b2"],
    ["The Banshees of Inisherin", "Martin McDonagh", "Drama", 2022, "The sudden end of a friendship triggers consequences for a whole Irish island community.", "#16a34a"],
    ["Past Lives", "Celine Song", "Drama", 2023, "Two childhood sweethearts reunite after twenty years, reverberating through the lives they've built.", "#db2777"],
    ["Dune: Part Two", "Denis Villeneuve", "Science Fiction", 2024, "Paul Atreides unites with the Fremen on a warpath of revenge.", "#d97706"],
    ["Poor Things", "Yorgos Lanthimos", "Fantasy", 2023, "The fantastical evolution of Bella Baxter, brought back to life by an eccentric scientist.", "#7c3aed"],
    ["Oppenheimer", "Christopher Nolan", "Historical Drama", 2023, "The story of J. Robert Oppenheimer and his role in developing the atomic bomb.", "#0f172a"],
    ["Mission: Impossible – Fallout", "Christopher McQuarrie", "Action", 2018, "Ethan Hunt races against time as nuclear weapons fall into terrorist hands.", "#2563eb"],
  ];
  for (const movie of extra) insertMovie.run(...movie);
  logger.info({ added: extra.length }, "Expanded movies catalog");
}

export default db;
