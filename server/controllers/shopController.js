const Shop = require("../models/Shop");

async function listShops(req, res) {
  const shops = await Shop.find().sort({ code: 1 });
  res.json(shops);
}

module.exports = { listShops };