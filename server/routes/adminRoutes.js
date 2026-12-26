const express = require("express");
const { createShop, deleteShop } = require("../controllers/adminController");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth, requireRole("admin"));
router.post("/shops", createShop);
router.delete("/shops/:id", deleteShop);

module.exports = router;
