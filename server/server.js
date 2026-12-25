require("dotenv").config();
const shopRoutes = require("./routes/shopRoutes"); 
const express = require("express");
const cookieParser = require("cookie-parser");
const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const orderRoutes = require("./routes/orderRoutes");

const app = express();
const PORT = process.env.PORT || 4000;

app.use(express.json());            // 1. read JSON
app.use(cookieParser());            // 2. read cookies
app.use("/api/auth", authRoutes);   // 3. auth routes
app.use("/api/shops", shopRoutes);  // 4. shop routes
app.use("/api/orders", orderRoutes); // 5. order routes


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