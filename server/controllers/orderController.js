const mongoose = require("mongoose");
const { PDFDocument } = require("pdf-lib");
const Order = require("../models/Order");
const Shop = require("../models/Shop");
const { savePdf, deletePdf, getPdfLink } = require("../services/fileStorage");
const { sendNewOrder, sendShopChanged } = require("../services/live");
const { changeStatus, inQueue } = require("../services/orderStatus");

async function createOrder(req, res) {
  const { shopId, sides = "single" } = req.body || {};
  const copies = Number(req.body?.copies);
  const colour = req.body?.colour === "true";

  // 1. check the input
  if (!req.file || req.file.buffer.subarray(0, 5).toString() !== "%PDF-") {
    return res.status(400).json({ message: "Upload a real PDF file" });
  }
  if (!Number.isInteger(copies) || copies < 1 || copies > 50) {
    return res.status(400).json({ message: "Copies must be a whole number from 1 to 50" });
  }
  if (!["single", "double"].includes(sides) || !mongoose.isObjectIdOrHexString(shopId)) {
    return res.status(400).json({ message: "Choose a valid shop and print side" });
  }

  // 2. count the pages ourselves
  let pages;
  try {
    pages = (await PDFDocument.load(req.file.buffer)).getPageCount();
  } catch {
    return res.status(400).json({ message: "This PDF is damaged or has a password" });
  }

  // 3. one student can have only 3 active orders
  const active = await Order.countDocuments({
    studentId: req.user.id,
    status: { $in: inQueue },
  });
  if (active >= 3) {
    return res.status(409).json({ message: "You already have 3 active orders" });
  }

  // 4. check the limit and take a place in ONE database step
  const shop = await Shop.findOneAndUpdate(
    { _id: shopId, isOpen: true, $expr: { $lt: ["$activeOrders", "$orderLimit"] } },
    { $inc: { activeOrders: 1, lastToken: 1 } },
    { returnDocument: "after" }
  );
  if (!shop) {
    return res.status(409).json({ message: "This shop is closed or full" });
  }

  // 5. save the PDF and the order; undo everything if something fails
  let fileId;
  try {
    fileId = await savePdf(req.file.buffer);
    const order = await Order.create({
      studentId: req.user.id,
      shopId: shop._id,
      fileId,
      fileName: req.file.originalname,
      pages,
      copies,
      colour,
      sides,
      price: pages * copies * (colour ? shop.colourPrice : shop.bwPrice),
      token: `${shop.code}-${String(shop.lastToken).padStart(3, "0")}`,
    });
    sendNewOrder(order);
    sendShopChanged();
    res.status(201).json({
      id: order._id,
      token: order.token,
      pages,
      copies,
      price: order.price,
      status: order.status,
    });
  } catch (err) {
    await Shop.updateOne({ _id: shop._id }, { $inc: { activeOrders: -1 } });
    if (fileId) await deletePdf(fileId).catch(() => {});
    throw err;
  }
}

async function myOrders(req, res) {
  const orders = await Order.find({ studentId: req.user.id })
    .select("-fileId")
    .populate("shopId", "name block code")
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  // for waiting orders, count how many are in front
  for (const order of orders.filter((o) => o.status === "Pending")) {
    order.ahead = await Order.countDocuments({
      shopId: order.shopId._id,
      status: { $in: inQueue },
      createdAt: { $lt: order.createdAt },
    });
  }
  res.json(orders);
}

async function cancelOrder(req, res) {
  const order = await changeStatus(req.params.id, { studentId: req.user.id }, "Cancelled");
  if (!order) return res.status(409).json({ message: "Only a waiting order can be cancelled" });
  res.json({ id: order._id, status: order.status });
}

// ---------- shopkeeper ----------

async function shopQueue(req, res) {
  const orders = await Order.find({ shopId: req.user.shopId, status: { $in: [...inQueue, "Ready"] } })
    .select("-fileId")
    .populate("studentId", "name")
    .sort({ createdAt: 1 });
  res.json(orders);
}

async function getFile(req, res) {
  // searching with the shop ID means another shop's order is simply not found
  const order = await Order.findOne({
    _id: req.params.id,
    shopId: req.user.shopId,
    status: { $in: [...inQueue, "Ready"] },
  });
  if (!order) return res.status(404).json({ message: "Order not found" });
  res.json({ url: getPdfLink(order.fileId) });
}

async function updateStatus(req, res) {
  const { status, reason } = req.body || {};
  const shopStatuses = ["Printing", "Ready", "Collected", "Not collected", "Rejected"];
  if (!shopStatuses.includes(status)) {
    return res.status(400).json({ message: "Unknown status" });
  }

  const extra = {};
  if (status === "Collected") extra.paymentStatus = "paid"; // the student pays at the counter
  if (status === "Rejected") {
    if (typeof reason !== "string" || !reason.trim()) {
      return res.status(400).json({ message: "Tell the student why" });
    }
    extra.reason = reason.trim().slice(0, 200);
  }

  const order = await changeStatus(req.params.id, { shopId: req.user.shopId }, status, extra);
  if (!order) return res.status(409).json({ message: `This order cannot be changed to ${status}` });
  res.json({ id: order._id, status: order.status });
}

module.exports = { createOrder, myOrders, cancelOrder, shopQueue, getFile, updateStatus };
