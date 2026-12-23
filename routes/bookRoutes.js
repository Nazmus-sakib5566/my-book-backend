const express = require("express");

const {
  addBook,
  getBooks,
  getBook,
  updatePage,
  readAgain,
  updateNote,
  updateCategory,
  deleteBook,
  deleteCompletedBooks,
} = require("../controllers/bookController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// Every book route needs a logged-in user
router.use(authMiddleware);

// Add book
router.post("/", addBook);

// Get books (?status=active | completed)
router.get("/", getBooks);

// Clear history: delete all completed books
// (must stay above "/:id" so "completed" is not read as an id)
router.delete("/completed", deleteCompletedBooks);

// Get single book
router.get("/:id", getBook);

// Update reading page
router.patch("/:id/page", updatePage);

// Read a finished book again (stars kept)
router.patch("/:id/read-again", readAgain);

// Update note
router.patch("/:id/note", updateNote);

// Update category
router.patch("/:id/category", updateCategory);

// Delete book
router.delete("/:id", deleteBook);

module.exports = router;
