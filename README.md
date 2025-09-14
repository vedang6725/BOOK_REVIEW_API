# BOOK_REVIEW_API


## Base URL
`http://localhost:5000`

## Endpoints (summary)
- POST `/api/auth/signup` — register { name, email, password } -> returns token
- POST `/api/auth/login` — login { email, password } -> returns token
- POST `/api/books` — create book (protected: Bearer token) { title, author, genre, description }
- GET `/api/books` — list books, query: page, limit, author, genre
- GET `/api/books/:id` — book details including averageRating and paginated reviews (reviewsPage, reviewsLimit)
- POST `/api/books/:id/reviews` — add review (protected) { rating (1-5), comment }
- PUT `/api/reviews/:id` — update own review (protected) { rating, comment }
- DELETE `/api/reviews/:id` — delete own review (protected)
- GET `/:id?q=term` — search by title or author (partial/case-insensitive)

## Notes
- JWT token should be sent in `Authorization: Bearer <token>` header.
- Reviews are restricted to one per user per book (enforced by unique index and checks).
