require("dotenv").config();
const express = require("express");   // bring in the Express package
const app = express();                // create the server app
const PORT = process.env.PORT || 4000;
app.use(express.json());              // let the server read JSON sent to it

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.listen(PORT, (err) => {
  if (err) throw err;
  console.log(`Server running on port ${PORT}`);
});