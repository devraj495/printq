const Order = require("../models/Order");
const Shop = require("../models/Shop");
const { deletePdf } = require("./fileStorage");
const { sendStatus, sendShopChanged } = require("./live");
const payment = require("./payment");

// Each status can only be reached from the statuses listed beside it.
const allowedFrom = {
  Pending: ["Awaiting payment"],
  Printing: ["Pending"],
  Ready: ["Printing"],
  Collected: ["Ready"],
  "Not collected": ["Ready"],
  Rejected: ["Pending", "Printing"],
  Cancelled: ["Awaiting payment", "Pending"],
};

// These orders fill a place in the shop queue. An unpaid order holds its place for 15 minutes.
const inQueue = ["Awaiting payment", "Pending", "Printing"];
const PAY_MINUTES = 15;

// After these, nobody needs the PDF any more.
const finished = ["Collected", "Not collected", "Rejected", "Cancelled"];

// Moves an order to a new status. Returns null if the move is not allowed.
// "owner" is { shopId } or { studentId }, so people can only change their own orders.
async function changeStatus(orderId, owner, status, extra = {}) {
  // The old status is part of the search. If two people click together, only one matches.
  const before = await Order.findOneAndUpdate(
    { _id: orderId, status: { $in: allowedFrom[status] }, ...owner },
    { $set: { status, ...extra }, $push: { history: { status, at: new Date() } } },
    { returnDocument: "before" }
  );
  if (!before) return null;

  if (inQueue.includes(before.status) && !inQueue.includes(status)) {
    await Shop.updateOne({ _id: before.shopId, activeOrders: { $gt: 0 } }, { $inc: { activeOrders: -1 } });
  }
  if (finished.includes(status)) {
    // The status is already saved, so a failed delete must not break the request.
    await deletePdf(before.fileId).catch((err) => console.error("PDF not deleted:", before.fileId, err.message));
  }

  if (status === "Collected" && !before.paidAt) {
    await Order.updateOne({ _id: orderId }, { $set: { paidAt: new Date() } }); // paid at the counter
  }
  if ((status === "Rejected" || status === "Cancelled") && before.razorpayPaymentId) {
    await refundOrder(before, before.razorpayPaymentId);
  }

  const order = await Order.findById(orderId);
  sendStatus(order);
  sendShopChanged();
  return order;
}

async function refundOrder(order, paymentId) {
  // save "refund pending" first, so a failed refund is never forgotten
  await Order.updateOne({ _id: order._id }, { $set: { paymentStatus: "refund pending", razorpayPaymentId: paymentId } });
  try {
    await payment.refund(paymentId, order.price);
    await Order.updateOne({ _id: order._id }, { $set: { paymentStatus: "refunded" } });
  } catch (err) {
    console.error("Refund failed for order", order.token, err.error?.description || err.message);
  }
}

// Cancels orders that were not paid in time, so they stop holding a place.
async function cancelUnpaidOrders() {
  const oldest = new Date(Date.now() - PAY_MINUTES * 60 * 1000);
  const orders = await Order.find({ status: "Awaiting payment", createdAt: { $lt: oldest } });
  for (const order of orders) {
    // paid a moment ago? then the status has changed, and this must not cancel it
    await changeStatus(order._id, { status: "Awaiting payment" }, "Cancelled", { reason: "Not paid in time" });
  }
}

module.exports = { changeStatus, refundOrder, cancelUnpaidOrders, allowedFrom, inQueue };
