require("dotenv").config();
const authRoutes = require("./routes/authRoutes");  
const express = require("express");
const connectDB = require("./config/db");

const app = express();
const PORT = process.env.PORT || 4000;

app.use(express.json()); // read JSON sent to the server
app.use("/api/auth", authRoutes); 
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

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