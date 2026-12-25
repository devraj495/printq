const bcrypt = require("bcryptjs");
const Shop = require("../models/Shop");
const User = require("../models/User");
const { sendShopChanged } = require("../services/live");

// Creates a shop and the login for its shopkeeper together.
async function createShop(req, res) {
  const { name, block, code, bwPrice, colourPrice, email, password } = req.body || {};

  const texts = [name, block, code, email, password];
  if (!texts.every((t) => typeof t === "string" && t.trim())) {
    return res.status(400).json({ message: "Fill in every field" });
  }
  if (!/^[a-z0-9]{2,6}$/i.test(code.trim())) {
    return res.status(400).json({ message: "The code must be 2 to 6 letters or numbers, like 34A" });
  }
  if (![bwPrice, colourPrice].every((p) => Number.isInteger(p) && p >= 1 && p <= 1000)) {
    return res.status(400).json({ message: "Prices must be whole rupees from 1 to 1000" });
  }
  if (!email.includes("@") || password.length < 8 || password.length > 72) {
    return res.status(400).json({ message: "Enter a valid email and a password of 8 to 72 characters" });
  }

  let shop;
  try {
    const passwordHash = await bcrypt.hash(password, 10);
    shop = await Shop.create({ name, block, code, bwPrice, colourPrice });
    await User.create({ name, email, passwordHash, role: "shopkeeper", shopId: shop._id });
  } catch (err) {
    if (shop) await Shop.deleteOne({ _id: shop._id }); // do not leave a shop without a login
    if (err.code === 11000) {
      return res.status(409).json({ message: "That code, email or shop name in this block is already used" });
    }
    throw err;
  }
  sendShopChanged();
  res.status(201).json(shop);
}

module.exports = { createShop };
