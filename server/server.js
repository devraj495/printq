require("dotenv").config();
const app = require("./app");
const connectDB = require("./config/db");

const PORT = process.env.PORT || 4000;

// connect to the database first, then start the server
async function startServer() {
  try {
    await connectDB();
    app.listen(PORT, (err) => {
      if (err) throw err;
      console.log(`Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error("Could not start server:", err.message);
    process.exit(1);
  }
}

startServer();
