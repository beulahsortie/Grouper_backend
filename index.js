const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

async function getPool() {
  const pool = await mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'project_b1',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });
  return pool;
}

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});



// AUTH: Simple email login (no real password check, demo only)

app.post('/api/auth/login', async (req, res) => {
  const { email } = req.body;
  try {
    const pool = await getPool();
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    await pool.end();
    if (rows.length > 0) {
      res.json(rows[0]);
    } else {
      res.status(401).json({ error: 'Invalid email' });
    }
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PROFILE: Get user profile
app.get('/api/users/:id', async (req, res) => {
  try {
    const pool = await getPool();
    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.params.id]);
    await pool.end();
    if (rows.length > 0) res.json(rows[0]);
    else res.status(404).json({ error: 'User not found' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PROFILE: Update user profile (email, phone, location)
app.put('/api/users/:id', async (req, res) => {
  const { email, phone, location } = req.body;
  try {
    const pool = await getPool();
    await pool.query('UPDATE users SET email=?, phone=?, location=? WHERE id=?', [email, phone, location, req.params.id]);
    await pool.end();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// CHAT: List conversations for a user (userId=1 for demo)
app.get('/api/conversations', async (req, res) => {
  const userId = req.query.userId || 1;
  try {
    const pool = await getPool();
    const [rows] = await pool.query(`
      SELECT c.id, u2.name, u2.avatar_url
      FROM conversations c
      JOIN users u1 ON c.user1_id = u1.id
      JOIN users u2 ON c.user2_id = u2.id
      WHERE c.user1_id = ? OR c.user2_id = ?
    `, [userId, userId]);
    await pool.end();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// CHAT: Get messages for a conversation
app.get('/api/conversations/:id/messages', async (req, res) => {
  try {
    const pool = await getPool();
    const [rows] = await pool.query(`
      SELECT m.id, m.text, m.sender_id, u.name, u.avatar_url, m.created_at
      FROM messages m
      JOIN users u ON m.sender_id = u.id
      WHERE m.conversation_id = ?
      ORDER BY m.created_at ASC
    `, [req.params.id]);
    await pool.end();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// CHAT: Send a message (demo, no auth)
app.post('/api/conversations/:id/messages', async (req, res) => {
  const { sender_id, text } = req.body;
  try {
    const pool = await getPool();
    await pool.query('INSERT INTO messages (conversation_id, sender_id, text) VALUES (?, ?, ?)', [req.params.id, sender_id, text]);
    await pool.end();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// EXPLORE: List venues with reviews
app.get('/api/explore', async (req, res) => {
  try {
    const pool = await getPool();
    const [rows] = await pool.query(`
      SELECT v.*, AVG(r.rating) as avg_rating, COUNT(r.id) as review_count
      FROM venues v
      LEFT JOIN reviews r ON v.id = r.venue_id
      GROUP BY v.id
      LIMIT 20
    `);
    await pool.end();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// EXPLORE: Get reviews for a venue
app.get('/api/venues/:id/reviews', async (req, res) => {
  try {
    const pool = await getPool();
    const [rows] = await pool.query('SELECT * FROM reviews WHERE venue_id = ?', [req.params.id]);
    await pool.end();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// CHECKOUT: Book a venue
app.post('/api/bookings', async (req, res) => {
  const { user_id, venue_id, time, description } = req.body;
  try {
    const pool = await getPool();
    await pool.query('INSERT INTO bookings (user_id, venue_id, time, description) VALUES (?, ?, ?, ?)', [user_id, venue_id, time, description]);
    await pool.end();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// CHECKOUT: Get bookings for a user
app.get('/api/bookings', async (req, res) => {
  const userId = req.query.userId || 1;
  try {
    const pool = await getPool();
    const [rows] = await pool.query('SELECT * FROM bookings WHERE user_id = ?', [userId]);
    await pool.end();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});


app.get('/api/categories', async (req, res) => {
  try {
    const pool = await getPool();
    const [rows] = await pool.query('SELECT id, title, image_url FROM categories LIMIT 50');
    res.json(rows);
    await pool.end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/venues', async (req, res) => {
  try {
    const pool = await getPool();
    const [rows] = await pool.query('SELECT id, name, price, image_url FROM venues LIMIT 100');
    res.json(rows);
    await pool.end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

