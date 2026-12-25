const express = require("express");
const { createOrder, myOrders } = require("../controllers/orderController");
const { requireAuth, requireRole } = require("../middleware/auth");
const uploadPdf = require("../middleware/upload");

const router = express.Router();
router.post("/", requireAuth, requireRole("student"), uploadPdf, createOrder);
router.get("/my", requireAuth, requireRole("student"), myOrders);

module.exports = router;
