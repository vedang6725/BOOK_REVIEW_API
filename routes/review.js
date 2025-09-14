// routes/reviews.js
const express = require('express');
const asyncHandler = require('express-async-handler');
const Review = require('../models/Review');
const Book = require('../models/Book');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

/**
 * POST /books/:id/reviews
 * Create a review for book :id (authenticated). Only one review per user per book.
 */
router.post('/books/:id/reviews', protect, asyncHandler(async (req, res) => {
  const bookId = req.params.id;
  const { rating, comment } = req.body;

  if (!rating || rating < 1 || rating > 5) {
    res.status(400);
    throw new Error('Rating must be an integer between 1 and 5');
  }

  const book = await Book.findById(bookId);
  if (!book) {
    res.status(404);
    throw new Error('Book not found');
  }

  // Check if current user already has a review for this book
  const existing = await Review.findOne({ user: req.user._id, book: bookId });
  if (existing) {
    res.status(400);
    throw new Error('You have already reviewed this book');
  }

  const review = await Review.create({
    user: req.user._id,
    book: bookId,
    rating,
    comment
  });

  // Update book's aggregated fields (average and count)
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
  await book.save();

  const populated = await review.populate('user', 'name email');
  res.status(201).json(populated);
}));

/**
 * PUT /reviews/:id
 * Update own review
 */
router.put('/reviews/:id', protect, asyncHandler(async (req, res) => {
  const reviewId = req.params.id;
  const { rating, comment } = req.body;

  const review = await Review.findById(reviewId);
  if (!review) {
    res.status(404);
    throw new Error('Review not found');
  }
  if (review.user.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error('Not allowed to edit this review');
  }

  if (rating !== undefined) {
    if (rating < 1 || rating > 5) {
      res.status(400);
      throw new Error('Rating must be between 1 and 5');
    }
    review.rating = rating;
  }
  if (comment !== undefined) review.comment = comment;

  await review.save();

  // Recompute book averages
  const book = await Book.findById(review.book);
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
  await book.save();

  const populated = await Review.findById(review._id).populate('user', 'name email');
  res.json(populated);
}));

/**
 * DELETE /reviews/:id
 * Delete own review
 */
router.delete('/reviews/:id', protect, asyncHandler(async (req, res) => {
  const reviewId = req.params.id;
  const review = await Review.findById(reviewId);
  if (!review) {
    res.status(404);
    throw new Error('Review not found');
  }
  if (review.user.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error('Not allowed to delete this review');
  }
  const book = await Book.findById(review.book);
  await review.remove();

  // Recompute book aggregates after deletion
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
  await book.save();

  res.json({ message: 'Review deleted' });
}));

module.exports = router;
