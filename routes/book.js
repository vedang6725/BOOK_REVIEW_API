// routes/books.js
const express = require('express');
const asyncHandler = require('express-async-handler');
const Book = require('../models/Book');
const Review = require('../models/Review');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

/**
 * POST /books
 * Create a new book (authenticated)
 */
router.post('/', protect, asyncHandler(async (req, res) => {
  const { title, author, genre, description } = req.body;
  if (!title || !author) {
    res.status(400);
    throw new Error('Title and author are required');
  }
  const book = await Book.create({ title, author, genre, description });
  res.status(201).json(book);
}));

/**
 * GET /books
 * Get all books with pagination and optional filters by author and genre
 * Query params:
 *   page (default 1), limit (default 10), author, genre
 */
router.get('/', asyncHandler(async (req, res) => {
  let { page = 1, limit = 10, author, genre } = req.query;
  page = Number(page) || 1;
  limit = Math.min(Number(limit) || 10, 100);

  const filter = {};
  if (author) filter.author = { $regex: new RegExp(author, 'i') };
  if (genre) filter.genre = { $regex: new RegExp(genre, 'i') };

  const total = await Book.countDocuments(filter);
  const books = await Book.find(filter)
    .skip((page - 1) * limit)
    .limit(limit)
    .sort({ createdAt: -1 });

  res.json({
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
    data: books
  });
}));

/**
 * GET /books/:id
 * Get book details including average rating and reviews (reviews paginated)
 * Query params for reviews: reviewsPage (default 1), reviewsLimit (default 5)
 */
router.get('/:id', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const reviewsPage = Number(req.query.reviewsPage) || 1;
  const reviewsLimit = Math.min(Number(req.query.reviewsLimit) || 5, 50);

  const book = await Book.findById(id).lean();
  if (!book) {
    res.status(404);
    throw new Error('Book not found');
  }

  const reviewFilter = { book: book._id };
  const reviewsTotal = await Review.countDocuments(reviewFilter);
  const reviews = await Review.find(reviewFilter)
    .populate('user', 'name email')
    .sort({ createdAt: -1 })
    .skip((reviewsPage - 1) * reviewsLimit)
    .limit(reviewsLimit)
    .lean();

  // ensure averageRating is up-to-date (recompute from reviews for accuracy)
  const agg = await Review.aggregate([
    { $match: { book: book._id } },
    {
      $group: {
        _id: '$book',
        avgRating: { $avg: '$rating' },
        count: { $sum: 1 }
      }
    }
  ]);
  if (agg.length) {
    book.averageRating = Number(agg[0].avgRating.toFixed(2));
    book.ratingsCount = agg[0].count;
  } else {
    book.averageRating = 0;
    book.ratingsCount = 0;
  }

  res.json({
    book,
    reviews: {
      page: reviewsPage,
      limit: reviewsLimit,
      total: reviewsTotal,
      pages: Math.ceil(reviewsTotal / reviewsLimit),
      data: reviews
    }
  });
}));

/**
 * GET /search
 * Search books by title or author (partial, case-insensitive)
 * query param: q
 * optional pagination: page, limit
 */
router.get('/search', asyncHandler(async (req, res) => {
  // Note: this route placed under /books/search won't conflict because it's explicit.
  const q = req.query.q || '';
  const page = Number(req.query.page) || 1;
  const limit = Math.min(Number(req.query.limit) || 10, 100);

  if (!q.trim()) {
    return res.json({ page, limit, total: 0, pages: 0, data: [] });
  }

  const regex = { $regex: new RegExp(req.query.q, 'i') };
  const filter = { $or: [{ title: regex }, { author: regex }] };

  const total = await Book.countDocuments(filter);
  const results = await Book.find(filter)
    .skip((page - 1) * limit)
    .limit(limit)
    .sort({ createdAt: -1 });

  res.json({
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
    data: results
  });
}));

module.exports = router;
