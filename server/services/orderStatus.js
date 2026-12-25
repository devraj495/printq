const Order = require("../models/Order");
const Shop = require("../models/Shop");
const { deletePdf } = require("./fileStorage");
const { sendStatus, sendShopChanged } = require("./live");

// Each status can only be reached from the statuses listed beside it.
const allowedFrom = {
  Printing: ["Pending"],
  Ready: ["Printing"],
  Collected: ["Ready"],
  "Not collected": ["Ready"],
  Rejected: ["Pending", "Printing"],
  Cancelled: ["Pending"],
};

// These orders are still waiting for the shop, so they fill a place in its queue.
const inQueue = ["Pending", "Printing"];

// After these, nobody needs the PDF any more.
const finished = ["Collected", "Not collected", "Rejected", "Cancelled"];

// Moves an order to a new status. Returns null if the move is not allowed.
// "owner" is { shopId } or { studentId }, so people can only change their own orders.
async function changeStatus(orderId, owner, status, extra = {}) {
  // The old status is part of the search. If two people click together, only one matches.
  const before = await Order.findOneAndUpdate(
    { _id: orderId, ...owner, status: { $in: allowedFrom[status] } },
    { $set: { status, ...extra } },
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

  const order = await Order.findById(orderId);
  sendStatus(order);
  sendShopChanged();
  return order;
}

module.exports = { changeStatus, allowedFrom, inQueue };
