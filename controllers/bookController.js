const mongoose = require("mongoose");
const Book = require("../models/Book");
const { CATEGORY_KEYS, DEFAULT_CATEGORY } = require("../constants/categories");

const MAX_NOTE_LENGTH = 5000;

const isValidCategory = (value) => CATEGORY_KEYS.includes(value);

const invalidCategory = (res) =>
  res.status(400).json({
    success: false,
    message: "Invalid category",
  });

// ============================
// HELPERS
// ============================

const isCompleted = (book) => book.currentPage >= book.totalPages;

// Books finished before timesRead existed count as read once
const readCount = (book) =>
  isCompleted(book)
    ? Math.max(book.timesRead || 0, 1)
    : book.timesRead || 0;

// Adds percentage + completed info to a book document.
// Older books finished before completedAt existed fall back to updatedAt.
const withProgress = (book) => {
  const obj = book.toObject();
  const completed = isCompleted(obj);

  return {
    ...obj,
    percentage: Math.round((obj.currentPage / obj.totalPages) * 100),
    completed,
    completedAt: completed ? obj.completedAt || obj.updatedAt : null,
    timesRead: readCount(obj),
  };
};

// Starts a finished book again from page 0; its stars stay
const restartBook = (book) => {
  book.timesRead = readCount(book);
  book.currentPage = 0;
  book.completedAt = null;
};

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const invalidId = (res) =>
  res.status(404).json({
    success: false,
    message: "Book not found",
  });

const serverError = (res, label, error) => {
  console.error(`${label}:`, error);
  return res.status(500).json({
    success: false,
    message: "Server error, আবার চেষ্টা করুন",
  });
};

const findOwnBook = (req) =>
  Book.findOne({
    _id: req.params.id,
    userId: req.user.id,
  });

// ============================
// ADD BOOK
// ============================
const addBook = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const { totalPages } = req.body;
    const category = req.body.category || DEFAULT_CATEGORY;

    if (!isValidCategory(category)) {
      return invalidCategory(res);
    }

    if (!name || !totalPages) {
      return res.status(400).json({
        success: false,
        message: "Book name and total pages are required",
      });
    }

    const pages = Number(totalPages);

    if (!Number.isInteger(pages) || pages <= 0) {
      return res.status(400).json({
        success: false,
        message: "Total pages must be a valid number",
      });
    }

    // Same name as a finished book: read that one again, keeping its stars
    const finished = await Book.findOne({
      userId: req.user.id,
      name: { $regex: `^${escapeRegex(name)}$`, $options: "i" },
      $expr: { $gte: ["$currentPage", "$totalPages"] },
    }).sort({ completedAt: -1 });

    if (finished) {
      restartBook(finished);
      finished.totalPages = pages;
      finished.category = category;
      await finished.save();

      return res.status(200).json({
        success: true,
        message: "Reading again",
        restarted: true,
        data: withProgress(finished),
      });
    }

    const book = await Book.create({
      userId: req.user.id,
      name,
      category,
      totalPages: pages,
      currentPage: 0,
    });

    res.status(201).json({
      success: true,
      message: "Book added successfully",
      data: withProgress(book),
    });
  } catch (error) {
    serverError(res, "ADD BOOK ERROR", error);
  }
};

// ============================
// GET ALL BOOKS
// ?status=active     -> books still being read
// ?status=completed  -> finished books (history)
// no status          -> all books
// ============================
const getBooks = async (req, res) => {
  try {
    const { status } = req.query;

    const books = await Book.find({
      userId: req.user.id,
    }).sort({
      createdAt: -1,
    });

    let result = books.map(withProgress);

    if (status === "active") {
      result = result.filter((book) => !book.completed);
    } else if (status === "completed") {
      result = result
        .filter((book) => book.completed)
        .sort(
          (a, b) => new Date(b.completedAt) - new Date(a.completedAt)
        );
    }

    res.status(200).json({
      success: true,
      count: result.length,
      data: result,
    });
  } catch (error) {
    serverError(res, "GET BOOKS ERROR", error);
  }
};

// ============================
// GET SINGLE BOOK
// ============================
const getBook = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return invalidId(res);
    }

    const book = await findOwnBook(req);

    if (!book) {
      return invalidId(res);
    }

    res.status(200).json({
      success: true,
      data: withProgress(book),
    });
  } catch (error) {
    serverError(res, "GET BOOK ERROR", error);
  }
};

// ============================
// UPDATE CURRENT PAGE
// ============================
const updatePage = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return invalidId(res);
    }

    const book = await findOwnBook(req);

    if (!book) {
      return invalidId(res);
    }

    const page = Number(req.body.currentPage);

    if (!Number.isInteger(page)) {
      return res.status(400).json({
        success: false,
        message: "Current page must be a number",
      });
    }

    if (page < 0) {
      return res.status(400).json({
        success: false,
        message: "Page cannot be less than 0",
      });
    }

    if (page > book.totalPages) {
      return res.status(400).json({
        success: false,
        message: `Page cannot be greater than ${book.totalPages}`,
      });
    }

    const wasCompleted = isCompleted(book);
    book.currentPage = page;
    const nowCompleted = isCompleted(book);

    if (nowCompleted) {
      book.completedAt = book.completedAt || new Date();
    } else {
      book.completedAt = null;
    }

    // One star for each time the last page is reached; undo takes it back
    if (!wasCompleted && nowCompleted) {
      book.timesRead = (book.timesRead || 0) + 1;
    } else if (wasCompleted && !nowCompleted) {
      book.timesRead = Math.max((book.timesRead || 0) - 1, 0);
    }

    await book.save();

    res.status(200).json({
      success: true,
      message: "Reading progress updated",
      data: withProgress(book),
    });
  } catch (error) {
    serverError(res, "UPDATE PAGE ERROR", error);
  }
};

// ============================
// READ AGAIN (finished book back to page 0, stars kept)
// ============================
const readAgain = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return invalidId(res);
    }

    const book = await findOwnBook(req);

    if (!book) {
      return invalidId(res);
    }

    if (!isCompleted(book)) {
      return res.status(400).json({
        success: false,
        message: "বইটি এখনো শেষ হয়নি",
      });
    }

    restartBook(book);
    await book.save();

    res.status(200).json({
      success: true,
      message: "Reading again",
      data: withProgress(book),
    });
  } catch (error) {
    serverError(res, "READ AGAIN ERROR", error);
  }
};

// ============================
// UPDATE NOTE
// ============================
const updateNote = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return invalidId(res);
    }

    const note = String(req.body.note ?? "").trim();

    if (note.length > MAX_NOTE_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Note cannot be longer than ${MAX_NOTE_LENGTH} characters`,
      });
    }

    const book = await findOwnBook(req);

    if (!book) {
      return invalidId(res);
    }

    book.note = note;
    await book.save();

    res.status(200).json({
      success: true,
      message: "Note saved",
      data: withProgress(book),
    });
  } catch (error) {
    serverError(res, "UPDATE NOTE ERROR", error);
  }
};

// ============================
// UPDATE CATEGORY
// ============================
const updateCategory = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return invalidId(res);
    }

    const { category } = req.body;

    if (!isValidCategory(category)) {
      return invalidCategory(res);
    }

    const book = await findOwnBook(req);

    if (!book) {
      return invalidId(res);
    }

    book.category = category;
    await book.save();

    res.status(200).json({
      success: true,
      message: "Category updated",
      data: withProgress(book),
    });
  } catch (error) {
    serverError(res, "UPDATE CATEGORY ERROR", error);
  }
};

// ============================
// DELETE BOOK
// ============================
const deleteBook = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return invalidId(res);
    }

    const book = await Book.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id,
    });

    if (!book) {
      return invalidId(res);
    }

    res.status(200).json({
      success: true,
      message: "Book deleted successfully",
    });
  } catch (error) {
    serverError(res, "DELETE BOOK ERROR", error);
  }
};

// ============================
// DELETE ALL COMPLETED BOOKS (clear history)
// ============================
const deleteCompletedBooks = async (req, res) => {
  try {
    const result = await Book.deleteMany({
      userId: req.user.id,
      $expr: { $gte: ["$currentPage", "$totalPages"] },
    });

    res.status(200).json({
      success: true,
      message: "History cleared",
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    serverError(res, "CLEAR HISTORY ERROR", error);
  }
};

module.exports = {
  addBook,
  getBooks,
  getBook,
  updatePage,
  readAgain,
  updateNote,
  updateCategory,
  deleteBook,
  deleteCompletedBooks,
};
