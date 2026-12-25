const express = require("express");   // bring in the Express package
const app = express();                // create the server app

app.use(express.json());              // let the server read JSON sent to it

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.listen(4000, () => console.log("Server running on port 4000"));