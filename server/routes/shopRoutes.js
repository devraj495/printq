const express = require("express");
const { listShops } = require("../controllers/shopController");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();
router.get("/", requireAuth, listShops);

module.exports = router;