const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { start, stop, call, makeShop, loginAs, placeOrder, openFile, fakes } = require("./setup");
const Shop = require("../models/Shop");
const Order = require("../models/Order");
const { cancelUnpaidOrders } = require("../services/orderStatus");

before(start);
after(stop);

const setStatus = (cookie, id, status, reason) =>
  call("PATCH", `/orders/${id}/status`, { cookie, body: { status, reason } });

test("signup cannot make an admin", async () => {
  const body = { name: "A", email: "a@example.com", password: "test12345", role: "admin" };
  const res = await call("POST", "/auth/register", { body });
  assert.equal(res.status, 201);
  assert.equal(res.body.role, "student");
  assert.equal((await call("POST", "/auth/register", { body })).status, 409); // same email again
});

test("login refuses a wrong password and a database trick", async () => {
  const bad = await call("POST", "/auth/login", { body: { email: "a@example.com", password: "wrong" } });
  assert.equal(bad.status, 401);
  const trick = await call("POST", "/auth/login", { body: { email: { $ne: null }, password: { $ne: null } } });
  assert.equal(trick.status, 400);
});

test("price is pages x copies x the shop's rate", async () => {
  const shop = await makeShop();
  const student = await loginAs("student");
  assert.equal((await placeOrder(student, shop._id, { pages: 5, copies: 2, price: 1 })).body.price, 20);
  assert.equal((await placeOrder(student, shop._id, { pages: 3, colour: true })).body.price, 30);
});

test("bad files and copies are refused", async () => {
  const shop = await makeShop();
  const student = await loginAs("student");
  const cases = [
    [{ file: Buffer.from("a photo") }, 400],
    [{ file: Buffer.from("%PDF-1.7 damaged") }, 400],
    [{ file: Buffer.alloc(11 * 1024 * 1024) }, 413],
    [{ copies: 0 }, 400],
    [{ copies: 2.5 }, 400],
    [{ copies: 51 }, 400],
  ];
  for (const [fields, expected] of cases) {
    assert.equal((await placeOrder(student, shop._id, fields)).status, expected);
  }
  assert.equal((await Shop.findById(shop._id)).activeOrders, 0);
});

test("10 students cannot overfill a shop with 4 places", async () => {
  const shop = await makeShop({ orderLimit: 4 });
  const students = await Promise.all(Array.from({ length: 10 }, () => loginAs("student")));
  const results = await Promise.all(students.map((s) => placeOrder(s, shop._id)));
  const accepted = results.filter((r) => r.status === 201);
  assert.equal(accepted.length, 4);
  assert.equal(new Set(accepted.map((r) => r.body.token)).size, 4); // every token is different
  assert.equal(results.filter((r) => r.status === 409).length, 6);
});

test("a failed upload gives the place back", async () => {
  const shop = await makeShop();
  const student = await loginAs("student");
  fakes.uploadFails = true;
  const res = await placeOrder(student, shop._id);
  fakes.uploadFails = false;
  assert.equal(res.status, 500);
  assert.equal((await Shop.findById(shop._id)).activeOrders, 0);
});

test("each role reaches only its own routes and orders", async () => {
  const shop = await makeShop();
  const student = await loginAs("student");
  const keeper = await loginAs("shopkeeper", shop._id);
  const otherKeeper = await loginAs("shopkeeper", (await makeShop())._id);
  const { id } = (await placeOrder(student, shop._id)).body;

  assert.equal((await call("GET", "/orders/queue")).status, 401);
  assert.equal((await call("GET", "/orders/queue", { cookie: student })).status, 403);
  assert.equal((await call("POST", "/admin/shops", { cookie: keeper, body: {} })).status, 403);
  assert.equal((await call("GET", `/orders/${id}/file`, { cookie: otherKeeper })).status, 404);
  assert.equal((await setStatus(otherKeeper, id, "Printing")).status, 409);
  assert.equal((await call("PATCH", `/orders/${id}/cancel`, { cookie: await loginAs("student") })).status, 409);
  assert.equal((await call("GET", "/orders/queue", { cookie: keeper })).body.length, 1);
});

test("the shop opens the PDF in the browser, and a storage error is clear", async () => {
  const shop = await makeShop();
  const keeper = await loginAs("shopkeeper", shop._id);
  const { id } = (await placeOrder(await loginAs("student"), shop._id)).body;

  const res = await openFile(keeper, id);
  assert.equal(res.headers.get("content-type"), "application/pdf");
  assert.match(res.headers.get("content-disposition"), /^inline/); // shown, not downloaded
  assert.equal(await res.text(), "%PDF-test");

  fakes.storageFails = true;
  assert.equal((await openFile(keeper, id)).status, 502);
  fakes.storageFails = false;
});

test("status follows the order Pending, Printing, Ready, Collected", async () => {
  const shop = await makeShop();
  const student = await loginAs("student");
  const keeper = await loginAs("shopkeeper", shop._id);
  const { id } = (await placeOrder(student, shop._id)).body;

  assert.equal((await setStatus(keeper, id, "Ready")).status, 409); // cannot skip Printing
  assert.equal((await setStatus(keeper, id, "Printing")).status, 200);
  assert.equal((await call("PATCH", `/orders/${id}/cancel`, { cookie: student })).status, 409); // too late

  const clicks = await Promise.all([setStatus(keeper, id, "Ready"), setStatus(keeper, id, "Ready")]);
  assert.deepEqual(clicks.map((c) => c.status).sort(), [200, 409]); // a double click counts once
  assert.equal((await Shop.findById(shop._id)).activeOrders, 0); // Ready frees the place

  assert.equal((await setStatus(keeper, id, "Collected")).status, 200);
  const order = await Order.findById(id);
  assert.equal(order.paymentStatus, "paid");
  assert.ok(fakes.deleted.includes(order.fileId)); // the PDF is gone
});

test("a shopkeeper can close the shop, and an admin can add one", async () => {
  const shop = await makeShop();
  const keeper = await loginAs("shopkeeper", shop._id);
  await call("PATCH", "/shops/mine", { cookie: keeper, body: { isOpen: false } });
  assert.equal((await placeOrder(await loginAs("student"), shop._id)).status, 409);
  assert.equal((await call("PATCH", "/shops/mine", { cookie: keeper, body: { bwPrice: -5 } })).status, 400);

  const admin = await loginAs("admin");
  const body = { name: "New", block: "40", code: "40A", bwPrice: 2, colourPrice: 9, email: "n@example.com", password: "test12345" };
  assert.equal((await call("POST", "/admin/shops", { cookie: admin, body })).status, 201);
  // a used email must not leave a shop behind
  assert.equal((await call("POST", "/admin/shops", { cookie: admin, body: { ...body, code: "40B", name: "B" } })).status, 409);
  assert.equal(await Shop.countDocuments({ code: "40B" }), 0);
});

test("online payment: only a real signature sends the order to the shop", async (t) => {
  process.env.RAZORPAY_KEY_ID = "rzp_test_x";
  process.env.RAZORPAY_KEY_SECRET = "secret";
  t.after(() => (process.env.RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_SECRET = ""));

  const shop = await makeShop();
  const student = await loginAs("student");
  const keeper = await loginAs("shopkeeper", shop._id);
  const queue = async () => (await call("GET", "/orders/queue", { cookie: keeper })).body.length;
  const sign = (id) => crypto.createHmac("sha256", "secret").update(`order_test|${id}`).digest("hex");
  const pay = (id, paymentId, signature) =>
    call("POST", `/orders/${id}/payment`, {
      cookie: student,
      body: { razorpay_payment_id: paymentId, razorpay_signature: signature },
    });

  const first = (await placeOrder(student, shop._id)).body;
  assert.equal(first.status, "Awaiting payment");
  assert.equal(await queue(), 0);
  assert.equal((await pay(first.id, "pay_1", "00")).status, 400); // fake signature
  assert.equal((await pay(first.id, "pay_1", sign("pay_1"))).status, 200);
  assert.equal(await queue(), 1);

  // a rejected order that was paid is refunded
  assert.equal((await setStatus(keeper, first.id, "Rejected")).status, 400); // a reason is needed
  await setStatus(keeper, first.id, "Rejected", "No ink");
  assert.equal((await Order.findById(first.id)).paymentStatus, "refunded");

  // not paid for 16 minutes: cancelled, and paying late gives the money back
  const second = (await placeOrder(student, shop._id)).body;
  await Order.collection.updateOne({ token: second.token }, { $set: { createdAt: new Date(Date.now() - 16 * 60000) } });
  await cancelUnpaidOrders();
  assert.equal((await Shop.findById(shop._id)).activeOrders, 0);
  assert.equal((await pay(second.id, "pay_2", sign("pay_2"))).status, 409);
  assert.deepEqual(fakes.refunds, ["pay_1", "pay_2"]);
});

test("errors are JSON and show no file paths", async () => {
  const student = await loginAs("student");
  assert.equal((await call("PATCH", "/orders/not-an-id/cancel", { cookie: student })).status, 400);
  assert.deepEqual((await call("GET", "/nothing")).body, { message: "Not found" });
});
