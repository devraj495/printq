const mongoose = require("mongoose");
const { ObjectId } = mongoose.Schema.Types;

const orderSchema = new mongoose.Schema(
  {
    studentId: { type: ObjectId, ref: "User", required: true },
    shopId: { type: ObjectId, ref: "Shop", required: true },
    fileId: { type: String, required: true },
    fileName: { type: String, required: true },
    pages: { type: Number, required: true, min: 1, validate: Number.isInteger },
    copies: { type: Number, required: true, min: 1, max: 50, validate: Number.isInteger },
    colour: { type: Boolean, default: false },
    sides: { type: String, enum: ["single", "double"], default: "single" },
    paperSize: { type: String, enum: ["A4", "A3"], default: "A4" },
    finishing: { type: String, enum: ["none", "spiral", "lamination"], default: "none" },
    finishingPrice: { type: Number, default: 0, min: 0 }, // the part of the price for binding or lamination
    price: { type: Number, required: true, min: 0 },
    token: { type: String, required: true },
    status: {
      type: String,
      enum: ["Awaiting payment", "Pending", "Printing", "Ready", "Collected", "Not collected", "Cancelled", "Rejected"],
      default: "Pending",
    },
    note: { type: String, trim: true, maxlength: 300 },   // a message from the student to the shop
    reason: { type: String, trim: true, maxlength: 200 }, // why the shop rejected it
    paymentStatus: {
      type: String,
      enum: ["unpaid", "paid", "refund pending", "refunded"],
      default: "unpaid",
    },
    paidAt: { type: Date },
    history: [{ _id: false, status: String, at: Date }], // when each status began
    razorpayOrderId: { type: String },   // set only for online payment
    razorpayPaymentId: { type: String },
  },
  { timestamps: true }
);

orderSchema.index({ shopId: 1, status: 1, createdAt: 1 });    // fast shop queue
orderSchema.index({ studentId: 1, createdAt: -1 });           // fast "My Orders"
orderSchema.index({ shopId: 1, token: 1 }, { unique: true }); // no repeated token in a shop

module.exports = mongoose.model("Order", orderSchema);
