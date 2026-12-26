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
    removed: { type: Boolean, default: false }, // hidden, but old orders can still show its name
    // Only the shopkeeper sets prices. 0 means "not set yet", and the shop cannot open.
    bwPrice: { type: Number, default: 0, min: 0 },
    colourPrice: { type: Number, default: 0, min: 0 },
    // sample prices that the shopkeeper can change; 0 means "not offered"
    a3BwPrice: { type: Number, default: 4, min: 0 },
    a3ColourPrice: { type: Number, default: 20, min: 0 },
    spiralPrice: { type: Number, default: 40, min: 0 },     // for each copy
    laminationPrice: { type: Number, default: 10, min: 0 }, // for each page
    description: { type: String, trim: true, maxlength: 300 },
    phone: { type: String, trim: true, maxlength: 20 },
    hours: { type: String, trim: true, maxlength: 60 },     // like 9 AM to 7 PM
  },
  { timestamps: true }
);

// the same block cannot have two shops with the same name
shopSchema.index({ block: 1, name: 1 }, { unique: true });

module.exports = mongoose.model("Shop", shopSchema);
