const path = require("path");
const express = require("express");
const cookieParser = require("cookie-parser");
const authRoutes = require("./routes/authRoutes");
const shopRoutes = require("./routes/shopRoutes");
const orderRoutes = require("./routes/orderRoutes");
const adminRoutes = require("./routes/adminRoutes");
const { notFound, errorHandler } = require("./middleware/errors");

const app = express();

// a hosting site puts one proxy in front of the app; this reads the real visitor address
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);

// the order matters: read the request, run the routes, then handle what is left
app.use(express.json());
app.use(cookieParser());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});
app.use("/api/auth", authRoutes);
app.use("/api/shops", shopRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/admin", adminRoutes);

app.use("/api", notFound);

// When online, Express also serves the built React app, so everything has one address.
if (process.env.NODE_ENV === "production") {
  const site = path.join(__dirname, "../client/dist");
  app.use(express.static(site));
  app.use((req, res) => res.sendFile(path.join(site, "index.html")));
}
app.use(errorHandler);

module.exports = app;
