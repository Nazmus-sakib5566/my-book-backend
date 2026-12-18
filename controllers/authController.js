const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;
const TOKEN_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";

// REGISTER
const registerUser = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!name || !email || !password) {
      return res.status(400).json({ message: "সব তথ্য দিন" });
    }

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ message: "সঠিক ইমেইল দিন" });
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      return res
        .status(400)
        .json({ message: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "এই ইমেইল দিয়ে আগে থেকে অ্যাকাউন্ট আছে" });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
    });

    res.status(201).json({
      message: "রেজিস্ট্রেশন সফল হয়েছে",
      user: { id: user._id, name: user.name, email: user.email },
    });
  } catch (error) {
    // Two registrations with the same email at the same moment
    if (error.code === 11000) {
      return res.status(400).json({ message: "এই ইমেইল দিয়ে আগে থেকে অ্যাকাউন্ট আছে" });
    }
    console.error("REGISTER ERROR:", error);
    res.status(500).json({ message: "Server error, আবার চেষ্টা করুন" });
  }
};

// LOGIN
const loginUser = async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!email || !password) {
      return res.status(400).json({ message: "ইমেইল এবং পাসওয়ার্ড দিন" });
    }

    // Same message for unknown email and wrong password,
    // so nobody can find out which emails are registered.
    const invalidMessage = "ইমেইল বা পাসওয়ার্ড ভুল";

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: invalidMessage });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: invalidMessage });
    }

    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: TOKEN_EXPIRES_IN }
    );

    res.status(200).json({
      message: "লগইন সফল হয়েছে",
      token,
      user: { id: user._id, name: user.name, email: user.email },
    });
  } catch (error) {
    console.error("LOGIN ERROR:", error);
    res.status(500).json({ message: "Server error, আবার চেষ্টা করুন" });
  }
};

module.exports = { registerUser, loginUser };
