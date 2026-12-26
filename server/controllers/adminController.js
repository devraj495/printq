const bcrypt = require("bcryptjs");
const Order = require("../models/Order");
const Shop = require("../models/Shop");
const User = require("../models/User");
const { isEmail, isPassword } = require("../services/checks");
const { sendShopChanged } = require("../services/live");

// Creates a shop and the login for its shopkeeper together. The shop starts closed
// with no prices, because only the shopkeeper decides them.
async function createShop(req, res) {
  const { name, block, code, email, password } = req.body || {};

  const texts = [name, block, code, email, password];
  if (!texts.every((t) => typeof t === "string" && t.trim())) {
    return res.status(400).json({ message: "Fill in every field" });
  }
  if (!/^[a-z0-9]{2,6}$/i.test(code.trim())) {
    return res.status(400).json({ message: "The code must be 2 to 6 letters or numbers, like 34A" });
  }
  if (!isEmail(email) || !isPassword(password)) {
    return res.status(400).json({ message: "Enter a valid email and a password of 8 to 72 characters" });
  }

  let shop;
  try {
    const passwordHash = await bcrypt.hash(password, 10);
    shop = await Shop.create({
      name, block, code, isOpen: false,
      bwPrice: 0, colourPrice: 0, a3BwPrice: 0, a3ColourPrice: 0, spiralPrice: 0, laminationPrice: 0,
    });
    await User.create({ name, email, passwordHash, role: "shopkeeper", shopId: shop._id });
  } catch (err) {
    if (shop) await Shop.deleteOne({ _id: shop._id }); // do not leave a shop without a login
    if (err.code === 11000) {
      return res.status(409).json({ message: "That code, email or shop name in this block is already used, maybe by a deleted shop" });
    }
    throw err;
  }
  sendShopChanged();
  res.status(201).json(shop);
}

// "Deletes" a shop: it disappears and its shopkeeper cannot log in. The record stays,
// so students keep their order history. A shop with unfinished orders cannot be deleted.
async function deleteShop(req, res) {
  const { id } = req.params;
  const uncollected = await Order.countDocuments({ shopId: id, status: "Ready" });

  // The check for waiting orders and the delete are one step, so a new order cannot slip in between.
  const shop = uncollected
    ? null
    : await Shop.findOneAndUpdate(
        { _id: id, removed: { $ne: true }, activeOrders: 0 },
        { $set: { removed: true, isOpen: false } },
        { returnDocument: "after" }
      );
  if (!shop) {
    const exists = await Shop.exists({ _id: id, removed: { $ne: true } });
    if (!exists) return res.status(404).json({ message: "Shop not found" });
    return res.status(409).json({ message: "This shop has unfinished orders. Ask the shopkeeper to finish them first." });
  }

  await User.deleteMany({ role: "shopkeeper", shopId: shop._id });
  sendShopChanged();
  res.json({ message: `${shop.name} was deleted` });
}

module.exports = { createShop, deleteShop };
