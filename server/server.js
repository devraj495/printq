require("dotenv").config();
const express = require("express");            // bring in the Express package
const connectDB = require("./config/db");      // NEW: our database function

const app = express();                         // create the server app
const PORT = process.env.PORT || 4000;

app.use(express.json());                       // let the server read JSON sent to it

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// NEW: connect to the database first, then start the server
async function startServer() {
  try {
    await connectDB();                         // wait for MongoDB
    app.listen(PORT, (err) => {
      if (err) throw err;
      console.log(`Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error("Could not connect to MongoDB:", err.message);
    process.exit(1);                           // stop the app
  }
}

startServer();                                 // run the function above