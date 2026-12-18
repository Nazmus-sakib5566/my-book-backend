const { rateLimit } = require("express-rate-limit");

// Failed logins per IP: 10 tries every 15 minutes.
// Successful logins are not counted.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "অনেকবার ভুল চেষ্টা হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন।",
  },
});

// New accounts per IP: 5 every hour.
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "অনেকগুলো account তৈরি হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",
  },
});

module.exports = { loginLimiter, registerLimiter };
