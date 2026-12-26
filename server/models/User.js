const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, maxlength: 20 },
    college: { type: String, trim: true, maxlength: 100 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["student", "shopkeeper", "admin"], default: "student" },
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      // only a shopkeeper must have a shop
      required: function () {
        return this.role === "shopkeeper";
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);