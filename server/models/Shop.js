const mongoose = require("mongoose");

const shopSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    block: { type: String, required: true, trim: true },   // many shops can share a block
    code: { type: String, required: true, unique: true, uppercase: true, trim: true }, // like 34A
    isOpen: { type: Boolean, default: true },
    orderLimit: { type: Number, default: 20, min: 1, validate: Number.isInteger },
    activeOrders: { type: Number, default: 0, min: 0 },
    lastToken: { type: Number, default: 0 },
    bwPrice: { type: Number, required: true, min: 0 },
    colourPrice: { type: Number, required: true, min: 0 },
  },
  { timestamps: true }
);

// the same block cannot have two shops with the same name
shopSchema.index({ block: 1, name: 1 }, { unique: true });

module.exports = mongoose.model("Shop", shopSchema);