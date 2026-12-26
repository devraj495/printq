// Starts the real app with a throw-away database. Cloudinary and Razorpay are
// replaced with fakes, so tests never use real accounts.
process.env.JWT_SECRET = "test-secret";
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_SECRET = "fake";
process.env.RAZORPAY_KEY_ID = "";
process.env.RAZORPAY_KEY_SECRET = "";

const { Writable } = require("node:stream");
const { MongoMemoryServer } = require("mongodb-memory-server-core");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { PDFDocument } = require("pdf-lib");
const cloudinary = require("../config/cloudinary");
const payment = require("../services/payment");
const User = require("../models/User");
const Shop = require("../models/Shop");
const Order = require("../models/Order");

const realFetch = global.fetch;
const fakes = { uploadFails: false, storageFails: false, refundFails: false, deleted: [], refunds: [] };

cloudinary.uploader.upload_stream = (options, done) => {
  const stream = new Writable({ write: (chunk, encoding, next) => next() });
  stream.on("finish", () =>
    fakes.uploadFails ? done(new Error("upload failed")) : done(null, { public_id: options.public_id })
  );
  return stream;
};
cloudinary.uploader.destroy = async (id) => fakes.deleted.push(id);
global.fetch = (url, options) => {
  if (!String(url).includes("cloudinary.com")) return realFetch(url, options);
  return Promise.resolve(fakes.storageFails ? new Response("", { status: 401 }) : new Response("%PDF-test"));
};
payment.startPayment = async () => "order_test";
payment.refund = async (paymentId) => {
  if (fakes.refundFails) throw new Error("refund failed");
  fakes.refunds.push(paymentId);
};

let mongo, server, base;

async function start() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Promise.all([User.init(), Shop.init(), Order.init()]); // build the unique indexes
  server = require("../app").listen(0); // 0 = any free port
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
}

async function stop() {
  server.close();
  await mongoose.disconnect();
  await mongo.stop();
}

async function call(method, path, { cookie = "", body, form } = {}) {
  const headers = { cookie };
  if (body) headers["Content-Type"] = "application/json";
  const res = await fetch(base + path, { method, headers, body: form || (body && JSON.stringify(body)) });
  return { status: res.status, body: await res.json(), cookie: res.headers.get("set-cookie")?.split(";")[0] };
}

let count = 0;
async function makeShop(extra = {}) {
  const n = ++count;
  return Shop.create({ name: `Shop ${n}`, block: "34", code: `S${n}`, bwPrice: 2, colourPrice: 10, ...extra });
}

async function loginAs(role, shopId) {
  const email = `${role}${++count}@example.com`;
  const passwordHash = await bcrypt.hash("test12345", 4);
  await User.create({ name: role, email, passwordHash, role, shopId });
  return (await call("POST", "/auth/login", { body: { email, password: "test12345" } })).cookie;
}

async function makePdf(pages) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage();
  return Buffer.from(await doc.save());
}

async function placeOrder(cookie, shopId, { pages = 1, file, fileName = "notes.pdf", ...fields } = {}) {
  const form = new FormData();
  form.append("file", new Blob([file || (await makePdf(pages))]), fileName);
  form.append("shopId", String(shopId));
  for (const [key, value] of Object.entries({ copies: 1, ...fields })) form.append(key, String(value));
  return call("POST", "/orders", { cookie, form });
}

const openFile = (cookie, id) => fetch(`${base}/orders/${id}/file`, { headers: { cookie } });
const openText = async (cookie, path) => (await fetch(base + path, { headers: { cookie } })).text();

module.exports = { start, stop, openFile, openText, call, makeShop, loginAs, placeOrder, fakes };
