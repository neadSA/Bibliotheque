import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import db from "../lib/db";

const router = Router();

const JWT_SECRET = process.env["SESSION_SECRET"] ?? "bibliotheque-secret";

router.post("/auth/register", async (req, res) => {
  const { username, email, password } = req.body as {
    username?: string;
    email?: string;
    password?: string;
  };

  if (!username || !email || !password) {
    res.status(400).json({ error: "username, email, and password are required" });
    return;
  }

  if (password.length < 6) {
    res.status(400).json({ error: "Password must be at least 6 characters" });
    return;
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const stmt = db.prepare(
      "INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)"
    );
    const result = stmt.run(username, email, passwordHash);
    const user = db
      .prepare("SELECT id, username, email, created_at FROM users WHERE id = ?")
      .get(result.lastInsertRowid) as { id: number; username: string; email: string; created_at: string };

    const token = jwt.sign({ userId: user.id, username: user.username }, JWT_SECRET, {
      expiresIn: "7d",
    });

    res.status(201).json({ user, token });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("UNIQUE constraint failed")) {
      res.status(409).json({ error: "Username or email already taken" });
    } else {
      req.log.error({ err }, "Registration failed");
      res.status(500).json({ error: "Registration failed" });
    }
  }
});

router.post("/auth/login", async (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };

  if (!email || !password) {
    res.status(400).json({ error: "email and password are required" });
    return;
  }

  try {
    const user = db
      .prepare("SELECT * FROM users WHERE email = ?")
      .get(email) as
      | { id: number; username: string; email: string; password_hash: string; created_at: string }
      | undefined;

    if (!user) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    const token = jwt.sign({ userId: user.id, username: user.username }, JWT_SECRET, {
      expiresIn: "7d",
    });

    res.json({
      user: { id: user.id, username: user.username, email: user.email, created_at: user.created_at },
      token,
    });
  } catch (err) {
    req.log.error({ err }, "Login failed");
    res.status(500).json({ error: "Login failed" });
  }
});

export default router;
