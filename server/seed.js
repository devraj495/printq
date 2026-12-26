require("dotenv").config();
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const Shop = require("./models/Shop");
const User = require("./models/User");

const shops = [
  { name: "Sharma Prints", block: "34", code: "34A", bwPrice: 2, colourPrice: 10 },
  { name: "Campus Xerox", block: "34", code: "34B", bwPrice: 1, colourPrice: 8 },
  { name: "Quick Print", block: "38", code: "38A", bwPrice: 2, colourPrice: 10 },
];

async function seed() {
  await connectDB();
  const passwordHash = await bcrypt.hash("shop12345", 10); // test password only

  for (const data of shops) {
    // skip anything that already exists, so running this twice is safe
    const shop = (await Shop.findOne({ code: data.code })) || (await Shop.create(data));
    if (shop.removed) await Shop.updateOne({ _id: shop._id }, { removed: false, isOpen: true }); // bring back a deleted test shop
    const email = `shop${data.code.toLowerCase()}@example.com`;
    if (!(await User.findOne({ email }))) {
      await User.create({ name: data.name, email, passwordHash, role: "shopkeeper", shopId: shop._id });
    }
    console.log(`Ready: ${data.code} ${data.name} (${email})`);
  }

  // Nobody can sign up as an admin, so the first one is made here.
  const adminEmail = "admin@example.com";
  if (!(await User.findOne({ email: adminEmail }))) {
    const adminHash = await bcrypt.hash("admin12345", 10); // test password only
    await User.create({ name: "Admin", email: adminEmail, passwordHash: adminHash, role: "admin" });
  }
  console.log(`Ready: admin (${adminEmail})`);

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});