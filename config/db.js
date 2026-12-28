const mongoose = require("mongoose");

const RETRY_MS = 5000;

// Queries that arrive while the database is still connecting wait this long
mongoose.set("bufferTimeoutMS", 25000);

// Keeps trying until connected. Exiting instead would make the host restart
// the whole server, which takes far longer than another attempt.
const connectDB = async () => {
  for (;;) {
    try {
      const conn = await mongoose.connect(process.env.MONGO_URI, {
        serverSelectionTimeoutMS: 10000,
      });

      console.log(`MongoDB Connected: ${conn.connection.host}`);
      return;
    } catch (error) {
      console.error("MongoDB connection failed, retrying:", error.message);
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
  }
};

module.exports = connectDB;
