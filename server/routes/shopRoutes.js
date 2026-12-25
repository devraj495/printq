const express = require("express");
const { listShops, myShop, updateMyShop } = require("../controllers/shopController");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();
router.get("/", requireAuth, listShops);
router.get("/mine", requireAuth, requireRole("shopkeeper"), myShop);
router.patch("/mine", requireAuth, requireRole("shopkeeper"), updateMyShop);

module.exports = router;
