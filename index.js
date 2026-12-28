// Load .env before anything else reads process.env
require("dotenv").config();

const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/authRoutes");
const connectDB = require("./config/db");
const keepAwake = require("./config/keepAwake");
const app = express();

// Render sits behind one proxy: read the real client IP for rate limiting
app.set("trust proxy", 1);

// ============================
// DATABASE
// ============================
connectDB();

// ============================
// MIDDLEWARE
// ============================
app.use(cors());
app.use(express.json());

// Express 5 leaves req.body undefined when a request has no JSON body.
// An empty object lets every route answer "missing field" (400), not 500.
app.use((req, res, next) => {
  req.body ??= {};
  next();
});

// ============================
// ROUTES
// ============================
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "My Book API is running",
  });
});

app.use("/api/books", require("./routes/bookRoutes"));
app.use("/api/auth", authRoutes);

// ============================
// SERVER
// ============================
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  keepAwake();
});