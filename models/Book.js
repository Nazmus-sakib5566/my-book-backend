const mongoose = require("mongoose");
const { CATEGORY_KEYS, DEFAULT_CATEGORY } = require("../constants/categories");

const bookSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    // Books added before categories existed read as "others"
    category: {
      type: String,
      enum: CATEGORY_KEYS,
      default: DEFAULT_CATEGORY,
    },

    totalPages: {
      type: Number,
      required: true,
      min: 1,
    },

    currentPage: {
      type: Number,
      default: 0,
      min: 0,
    },

    note: {
      type: String,
      default: "",
      maxlength: 5000,
    },

    // Set when currentPage reaches totalPages, cleared if it goes back
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Book", bookSchema);
