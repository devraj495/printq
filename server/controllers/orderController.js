const mongoose = require("mongoose");
const { PDFDocument } = require("pdf-lib");
const Order = require("../models/Order");
const Shop = require("../models/Shop");
const { savePdf, deletePdf, readPdf } = require("../services/fileStorage");
const { sendNewOrder, sendShopChanged } = require("../services/live");
const payment = require("../services/payment");
const { changeStatus, refundOrder, inQueue } = require("../services/orderStatus");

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
    const price = pages * copies * (colour ? shop.colourPrice : shop.bwPrice);
    const token = `${shop.code}-${String(shop.lastToken).padStart(3, "0")}`;
    const online = payment.isOnline();
    const razorpayOrderId = online ? await payment.startPayment(price, token) : undefined;

    const order = await Order.create({
      studentId: req.user.id,
      shopId: shop._id,
      fileId,
      fileName: req.file.originalname,
      pages,
      copies,
      colour,
      sides,
      price,
      token,
      status: online ? "Awaiting payment" : "Pending",
      razorpayOrderId,
    });
    if (!online) sendNewOrder(order); // an unpaid order is not shown to the shop yet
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

// what the Razorpay window needs to open
async function getPayment(req, res) {
  const order = await Order.findOne({ _id: req.params.id, studentId: req.user.id, status: "Awaiting payment" });
  if (!order) return res.status(404).json({ message: "This order is not waiting for payment" });
  res.json({
    key: process.env.RAZORPAY_KEY_ID, // the public key; the secret never leaves the server
    order_id: order.razorpayOrderId,
    amount: payment.paise(order.price),
    currency: "INR",
    description: `Print order ${order.token}`,
  });
}

async function confirmPayment(req, res) {
  const { razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body || {};
  if (typeof paymentId !== "string" || typeof signature !== "string") {
    return res.status(400).json({ message: "Payment details are missing" });
  }

  const order = await Order.findOne({ _id: req.params.id, studentId: req.user.id });
  if (!order?.razorpayOrderId) return res.status(404).json({ message: "Order not found" });
  if (!payment.isRealPayment(order.razorpayOrderId, paymentId, signature)) {
    return res.status(400).json({ message: "This payment could not be verified" });
  }
  if (order.razorpayPaymentId === paymentId) {
    return res.json({ id: order._id, status: order.status }); // already confirmed
  }

  const paid = await changeStatus(order._id, { studentId: req.user.id }, "Pending", {
    paymentStatus: "paid",
    razorpayPaymentId: paymentId,
  });
  if (!paid) {
    // the order was cancelled while the student was paying
    await refundOrder(order, paymentId);
    return res.status(409).json({ message: "This order was already cancelled. Your payment will be refunded." });
  }
  sendNewOrder(paid);
  res.json({ id: paid._id, status: paid.status });
}

async function cancelOrder(req, res) {
  const order = await changeStatus(req.params.id, { studentId: req.user.id }, "Cancelled");
  if (!order) return res.status(409).json({ message: "Only a waiting order can be cancelled" });
  res.json({ id: order._id, status: order.status });
}

// ---------- shopkeeper ----------

// a shop never sees an order that is not paid yet
const shopCanSee = ["Pending", "Printing", "Ready"];

async function shopQueue(req, res) {
  const orders = await Order.find({ shopId: req.user.shopId, status: { $in: shopCanSee } })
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
    status: { $in: shopCanSee },
  });
  if (!order) return res.status(404).json({ message: "Order not found" });

  let pdf;
  try {
    pdf = await readPdf(order.fileId);
  } catch (err) {
    console.error("PDF not opened for order", order.token, err.message);
    return res.status(502).json({ message: "The PDF could not be opened. Please try again." });
  }
  // "inline" shows the PDF in the tab instead of downloading it
  res.set({
    "Content-Type": "application/pdf",
    "Content-Disposition": `inline; filename="${order.token}.pdf"`,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.send(pdf);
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

module.exports = {
  createOrder,
  myOrders,
  getPayment,
  confirmPayment,
  cancelOrder,
  shopQueue,
  getFile,
  updateStatus,
};
