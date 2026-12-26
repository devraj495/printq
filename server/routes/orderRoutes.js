const express = require("express");
const orders = require("../controllers/orderController");
const { requireAuth, requireRole } = require("../middleware/auth");
const { uploadLimit } = require("../middleware/rateLimit");
const uploadPdf = require("../middleware/upload");

const router = express.Router();
router.use(requireAuth); // every order route needs a login

// student
router.post("/", requireRole("student"), uploadLimit, uploadPdf, orders.createOrder);
router.get("/my", requireRole("student"), orders.myOrders);
router.get("/my/summary", requireRole("student"), orders.mySummary);
router.get("/:id/payment", requireRole("student"), orders.getPayment);
router.post("/:id/payment", requireRole("student"), orders.confirmPayment);
router.patch("/:id/cancel", requireRole("student"), orders.cancelOrder);

// shopkeeper
router.get("/queue", requireRole("shopkeeper"), orders.shopQueue);
router.get("/shop", requireRole("shopkeeper"), orders.shopOrders);
router.get("/:id/file", requireRole("shopkeeper"), orders.getFile);
router.patch("/:id/status", requireRole("shopkeeper"), orders.updateStatus);

module.exports = router;
