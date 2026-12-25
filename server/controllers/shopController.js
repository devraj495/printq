const Shop = require("../models/Shop");
const { sendShopChanged } = require("../services/live");

async function listShops(req, res) {
  const shops = await Shop.find().sort({ code: 1 });
  res.json(shops);
}

// the shopkeeper's own shop
async function myShop(req, res) {
  const shop = await Shop.findById(req.user.shopId);
  if (!shop) return res.status(404).json({ message: "Shop not found" });
  res.json(shop);
}

async function updateMyShop(req, res) {
  const { isOpen, orderLimit, bwPrice, colourPrice } = req.body || {};
  const changes = {};

  if (isOpen !== undefined) {
    if (typeof isOpen !== "boolean") return res.status(400).json({ message: "Open must be true or false" });
    changes.isOpen = isOpen;
  }
  if (orderLimit !== undefined) {
    if (!Number.isInteger(orderLimit) || orderLimit < 1 || orderLimit > 200) {
      return res.status(400).json({ message: "The limit must be a whole number from 1 to 200" });
    }
    changes.orderLimit = orderLimit;
  }
  for (const [field, value] of Object.entries({ bwPrice, colourPrice })) {
    if (value === undefined) continue;
    if (!Number.isInteger(value) || value < 1 || value > 1000) {
      return res.status(400).json({ message: "Prices must be whole rupees from 1 to 1000" });
    }
    changes[field] = value;
  }

  const shop = await Shop.findByIdAndUpdate(req.user.shopId, { $set: changes }, { returnDocument: "after" });
  if (!shop) return res.status(404).json({ message: "Shop not found" });
  sendShopChanged();
  res.json(shop);
}

module.exports = { listShops, myShop, updateMyShop };
