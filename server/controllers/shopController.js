const mongoose = require("mongoose");
const Shop = require("../models/Shop");
const { sendShopChanged } = require("../services/live");
const { getSales, getSalesCsv } = require("../services/sales");

async function listShops(req, res) {
  // anyone can call this, so internal fields are left out
  const shops = await Shop.find({ removed: { $ne: true } }).select("-removed -lastToken -createdAt -updatedAt -__v").sort({ code: 1 });
  res.json(shops);
}

// the shopkeeper's own shop
async function myShop(req, res) {
  const shop = await Shop.findOne({ _id: req.user.shopId, removed: { $ne: true } });
  if (!shop) return res.status(404).json({ message: "Shop not found" });
  res.json(shop);
}

// the lowest value each number can have; 0 means "we do not offer this"
const numbers = {
  orderLimit: [1, 200],
  bwPrice: [1, 1000],
  colourPrice: [1, 1000],
  a3BwPrice: [0, 1000],
  a3ColourPrice: [0, 1000],
  spiralPrice: [0, 1000],
  laminationPrice: [0, 1000],
};
const texts = { description: 300, phone: 20, hours: 60 }; // longest length

async function updateMyShop(req, res) {
  const body = req.body || {};
  const changes = {}; // only fields we know are copied, so nobody can change "activeOrders"

  if (body.isOpen !== undefined) {
    if (typeof body.isOpen !== "boolean") return res.status(400).json({ message: "Open must be true or false" });
    changes.isOpen = body.isOpen;
  }
  for (const [field, [min, max]] of Object.entries(numbers)) {
    if (body[field] === undefined) continue;
    if (!Number.isInteger(body[field]) || body[field] < min || body[field] > max) {
      return res.status(400).json({ message: `Use whole numbers from ${min} to ${max}` });
    }
    changes[field] = body[field];
  }
  for (const [field, longest] of Object.entries(texts)) {
    if (body[field] === undefined) continue;
    if (typeof body[field] !== "string" || body[field].length > longest) {
      return res.status(400).json({ message: `Use ${longest} characters or fewer` });
    }
    changes[field] = body[field].trim();
  }

  const mine = { _id: req.user.shopId, removed: { $ne: true } };
  if (changes.isOpen) {
    const now = await Shop.findOne(mine);
    if (!now) return res.status(404).json({ message: "Shop not found" });
    if (!(changes.bwPrice ?? now.bwPrice) || !(changes.colourPrice ?? now.colourPrice)) {
      return res.status(409).json({ message: "Set your printing prices before you open the shop" });
    }
  }

  const shop = await Shop.findOneAndUpdate(mine, { $set: changes }, { returnDocument: "after" });
  if (!shop) return res.status(404).json({ message: "Shop not found" });
  sendShopChanged();
  res.json(shop);
}

// "aggregate" does not turn text into an ID by itself, so we do it here
const myShopId = (req) => new mongoose.Types.ObjectId(req.user.shopId);

async function mySales(req, res) {
  res.json(await getSales(myShopId(req), req.query.range));
}

async function downloadSales(req, res) {
  const csv = await getSalesCsv(myShopId(req), req.query.range);
  res.set({ "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="printq-sales.csv"' });
  res.send("\uFEFF" + csv); // the first mark tells Excel that the file is UTF-8
}

module.exports = { listShops, myShop, updateMyShop, mySales, downloadSales };
