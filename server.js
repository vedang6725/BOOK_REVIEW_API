// server.js
require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const connectDB = require('./config/db');

const authRoutes = require('./routes/auth');
const bookRoutes = require('./routes/book');
const reviewRoutes = require('./routes/review');

const app = express();

app.use(cors());
app.use(bodyParser.json());

// Connect DB
const MONGO_URI = process.env.MONGO_URI;
connectDB(MONGO_URI);

// Routes
app.use('/api/auth', authRoutes);       // /api/auth/signup, /api/auth/login
app.use('/api/books', bookRoutes);      // /api/books, /api/books/:id, /api/books/search
app.use('/api', reviewRoutes);          // includes /api/books/:id/reviews and /api/reviews/:id

// Also provide /search as requested (top-level /search)
app.get('/search', (req, res, next) => {
  // forward to /api/books/search handler by redirecting preserving query
  const query = Object.entries(req.query).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
  res.redirect(307, `/api/books/search?${query}`);
});

// Basic health
app.get('/', (req, res) => res.send('Book Review API is running'));

// Error handler middleware
app.use((err, req, res, next) => {
  const status = res.statusCode && res.statusCode !== 200 ? res.statusCode : 500;
  res.status(status).json({
    message: err.message,
    stack: process.env.NODE_ENV === 'production' ? '🥞' : err.stack
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
