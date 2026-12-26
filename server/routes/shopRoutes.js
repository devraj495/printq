const express = require("express");
const { listShops, myShop, updateMyShop, mySales, downloadSales } = require("../controllers/shopController");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();
router.get("/", listShops); // public, for the landing page
router.get("/mine", requireAuth, requireRole("shopkeeper"), myShop);
router.get("/mine/sales", requireAuth, requireRole("shopkeeper"), mySales);
router.get("/mine/sales.csv", requireAuth, requireRole("shopkeeper"), downloadSales);
router.patch("/mine", requireAuth, requireRole("shopkeeper"), updateMyShop);

module.exports = router;
