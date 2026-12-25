const express = require("express");
const { createShop } = require("../controllers/adminController");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth, requireRole("admin"));
router.post("/shops", createShop);

module.exports = router;
