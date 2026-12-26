const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { start, stop, call, makeShop, loginAs, placeOrder, openFile, openText, fakes } = require("./setup");
const Shop = require("../models/Shop");
const Order = require("../models/Order");
const User = require("../models/User");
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
  const body = { name: "New", block: "40", code: "40A", bwPrice: 99, email: "n@example.com", password: "test12345" };
  const added = await call("POST", "/admin/shops", { cookie: admin, body });
  assert.equal(added.status, 201);
  assert.deepEqual([added.body.bwPrice, added.body.isOpen], [0, false]); // the admin's price is ignored

  // the shopkeeper must set prices before opening
  const owner = (await call("POST", "/auth/login", { body })).cookie;
  const change = (changes) => call("PATCH", "/shops/mine", { cookie: owner, body: changes });
  assert.equal((await change({ isOpen: true })).status, 409);
  assert.equal((await change({ bwPrice: 3, colourPrice: 12 })).status, 200);
  assert.equal((await change({ isOpen: true })).status, 200);

  // a used email must not leave a shop behind
  assert.equal((await call("POST", "/admin/shops", { cookie: admin, body: { ...body, code: "40B", name: "B" } })).status, 409);
  assert.equal(await Shop.countDocuments({ code: "40B" }), 0);
});

test("an admin can delete a shop only when its orders are finished", async () => {
  const shop = await makeShop();
  const student = await loginAs("student");
  const keeper = await loginAs("shopkeeper", shop._id);
  const admin = await loginAs("admin");
  const remove = (cookie) => call("DELETE", `/admin/shops/${shop._id}`, { cookie });
  const { id } = (await placeOrder(student, shop._id)).body;

  assert.equal((await remove(keeper)).status, 403);
  assert.equal((await remove(admin)).status, 409); // Pending
  await setStatus(keeper, id, "Printing");
  await setStatus(keeper, id, "Ready");
  assert.equal((await remove(admin)).status, 409); // printed, but not collected
  await setStatus(keeper, id, "Collected");
  assert.equal((await remove(admin)).status, 200);
  assert.equal((await remove(admin)).status, 404);

  const shops = (await call("GET", "/shops")).body;
  assert.ok(!shops.some((s) => s._id === String(shop._id)));
  assert.equal((await placeOrder(student, shop._id)).status, 404);
  assert.equal((await call("GET", "/auth/me", { cookie: keeper })).status, 401); // the old login stops working
  assert.equal((await call("PATCH", "/shops/mine", { cookie: keeper, body: { isOpen: true } })).status, 404);
  assert.equal((await call("GET", "/orders/my", { cookie: student })).body[0].shopId.name, shop.name); // history stays
});

test("the shop sees the student's message", async () => {
  const shop = await makeShop();
  const student = await loginAs("student");
  const keeper = await loginAs("shopkeeper", shop._id);
  await placeOrder(student, shop._id, { note: "  Staple each copy  " });
  assert.equal((await call("GET", "/orders/queue", { cookie: keeper })).body[0].note, "Staple each copy");
  assert.equal((await placeOrder(student, shop._id, { note: "x".repeat(301) })).status, 400);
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

  // the same confirmation twice at once must not refund a good order
  const twice = (await placeOrder(student, shop._id)).body;
  const replies = await Promise.all([1, 2, 3].map(() => pay(twice.id, "pay_x", sign("pay_x"))));
  assert.deepEqual(replies.map((r) => r.status), [200, 200, 200]);
  assert.equal((await Order.findById(twice.id)).paymentStatus, "paid");
  assert.deepEqual(fakes.refunds, []);
  for (const s of ["Printing", "Ready", "Collected"]) await setStatus(keeper, twice.id, s);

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
  assert.equal((await pay(second.id, "pay_2", sign("pay_2"))).status, 409); // sent again: still not "success"
  assert.deepEqual(fakes.refunds, ["pay_1", "pay_2"]);

  // the payment window gets the price in paise, and never the secret key
  const third = (await placeOrder(student, shop._id)).body;
  const details = (await call("GET", `/orders/${third.id}/payment`, { cookie: student })).body;
  assert.equal(details.amount, third.price * 100);
  assert.ok(!JSON.stringify(details).includes("secret"));

  // a refund that fails is remembered, so the money is not forgotten
  await pay(third.id, "pay_3", sign("pay_3"));
  fakes.refundFails = true;
  t.after(() => (fakes.refundFails = false));
  assert.equal((await setStatus(keeper, third.id, "Rejected", "No ink")).status, 200);
  assert.equal((await Order.findById(third.id)).paymentStatus, "refund pending");
});

test("the shop can filter, search and page through its own orders", async () => {
  const shop = await makeShop();
  const other = await makeShop();
  const keeper = await loginAs("shopkeeper", shop._id);
  const student = await loginAs("student");
  const { id } = (await placeOrder(student, shop._id)).body;
  await placeOrder(student, other._id); // must not appear
  const copy = await Order.findById(id).select("-_id").lean();
  await Order.collection.insertMany(
    Array.from({ length: 20 }, (_, i) => ({ ...copy, token: `${shop.code}-${i + 101}`, status: "Collected" }))
  );
  const list = async (query) => (await call("GET", `/orders/shop${query}`, { cookie: keeper })).body;

  const first = await list("");
  assert.deepEqual([first.total, first.pages, first.orders.length], [21, 2, 20]);
  assert.equal((await list("?page=2")).orders.length, 1);
  assert.equal((await list("?status=Pending")).total, 1);
  assert.equal((await list("?search=-105")).orders[0].token, `${shop.code}-105`);
  assert.equal((await list("?search=.*")).total, 21); // symbols are removed, not run as a pattern
});

test("binding, lamination and A3 are added to the price, and must be offered", async () => {
  const shop = await makeShop({ spiralPrice: 40, laminationPrice: 10, a3ColourPrice: 20, a3BwPrice: 0 });
  const student = await loginAs("student");
  const price = async (fields) => (await placeOrder(student, shop._id, { pages: 5, copies: 2, ...fields })).body.price;
  assert.equal(await price({ finishing: "spiral" }), 100); // 5 x 2 x 2 + 40 x 2
  assert.equal(await price({ finishing: "lamination" }), 120); // 5 x 2 x 2 + 10 x 10
  assert.equal(await price({ paperSize: "A3", colour: true }), 200); // 5 x 2 x 20
  assert.equal((await placeOrder(student, shop._id, { paperSize: "A3" })).status, 400); // price 0 = not offered
});

test("sales count only paid orders of this shop, on the right day", async () => {
  const shop = await makeShop();
  const student = await loginAs("student");
  const keeper = await loginAs("shopkeeper", shop._id);
  const ids = [];
  for (const pages of [5, 10, 3]) ids.push((await placeOrder(student, shop._id, { pages })).body.id);
  for (const id of ids.slice(0, 2)) for (const s of ["Printing", "Ready", "Collected"]) await setStatus(keeper, id, s);
  await setStatus(keeper, ids[2], "Rejected", "No paper");
  // 00:30 in India is still the day before in UTC
  const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  await Order.updateOne({ _id: ids[1] }, { paidAt: new Date(`${today}T00:30:00+05:30`) });

  const { body } = await call("GET", "/shops/mine/sales?range=7", { cookie: keeper });
  assert.deepEqual(body.today, { sales: 30, orders: 2, pages: 15 });
  assert.equal(body.series.length, 7);
  assert.deepEqual(body.series.at(-1), { key: today, sales: 30, orders: 2, pages: 15 });
  assert.equal(body.breakdown[0].amount, 30);
  assert.equal((await call("GET", "/shops/mine/sales?range=12m", { cookie: keeper })).body.series.length, 12);

  const other = await loginAs("shopkeeper", (await makeShop())._id);
  assert.equal((await call("GET", "/shops/mine/sales", { cookie: other })).body.totals.sales, 0);
  assert.equal((await call("GET", "/shops/mine/sales", { cookie: student })).status, 403);

  const summary = (await call("GET", "/orders/my/summary", { cookie: student })).body;
  assert.deepEqual([summary.orders, summary.collected, summary.pages, summary.spent], [3, 2, 15, 30]);
  const mine = (await call("GET", "/orders/my", { cookie: student })).body.find((o) => o._id === ids[0]);
  assert.deepEqual(mine.history.map((h) => h.status), ["Pending", "Printing", "Ready", "Collected"]);
});

test("the sales file cannot run a formula in Excel", async () => {
  const shop = await makeShop();
  const student = await loginAs("student");
  const keeper = await loginAs("shopkeeper", shop._id);
  await call("PATCH", "/auth/me", { cookie: student, body: { name: "=HYPERLINK(1)" } });
  const { id } = (await placeOrder(student, shop._id)).body;
  for (const s of ["Printing", "Ready", "Collected"]) await setStatus(keeper, id, s);
  const csv = await openText(keeper, "/shops/mine/sales.csv?range=7");
  assert.match(csv, /"'=HYPERLINK\(1\)"/);
});

test("profile and password", async () => {
  const student = await loginAs("student");
  assert.equal((await call("PATCH", "/auth/me", { cookie: student, body: { name: "Asha", role: "admin" } })).body.role, "student");
  const change = (current, next) => call("POST", "/auth/password", { cookie: student, body: { current, next } });
  assert.equal((await change("wrong", "newpass123")).status, 400);
  assert.equal((await change("test12345", "newpass123")).status, 200);
  const shops = (await call("GET", "/shops")).body; // public, without internal fields
  assert.equal(shops[0].lastToken, undefined);
});

test("signup checks the email, name and password", async () => {
  const signup = (changes) =>
    call("POST", "/auth/register", { body: { name: "A", email: "ok@example.com", password: "test12345", ...changes } });
  assert.equal((await signup({ email: "@" })).status, 400);
  assert.equal((await signup({ name: "x".repeat(81) })).status, 400);
  assert.equal((await signup({ password: "é".repeat(72) })).status, 400); // 144 bytes; bcrypt reads only 72
});

test("Hindi file names stay readable", async () => {
  const shop = await makeShop();
  const student = await loginAs("student");
  await placeOrder(student, shop._id, { fileName: "नोट्स.pdf" });
  assert.equal((await call("GET", "/orders/my", { cookie: student })).body[0].fileName, "नोट्स.pdf");
});

test("common attacks fail", async () => {
  const shop = await makeShop();
  const owner = await loginAs("shopkeeper", shop._id);
  const student = await loginAs("student");
  const other = await loginAs("student");

  // file upload: only a real PDF is accepted, whatever its name says
  for (const fileName of ["selfie.jpg.php", "notes.pdf"]) {
    const file = Buffer.from("<?php system($_GET['c']); ?>");
    assert.equal((await placeOrder(student, shop._id, { file, fileName })).status, 400);
  }
  // order -1 item, or choose your own price, status and payment
  assert.equal((await placeOrder(student, shop._id, { copies: -1 })).status, 400);
  const order = (await placeOrder(student, shop._id, { price: 1, status: "Ready", paymentStatus: "paid" })).body;
  assert.equal(order.price, 2);
  assert.equal(order.status, "Pending");
  assert.notEqual((await Order.findById(order.id)).paymentStatus, "paid");

  // changing the ID in the address, and opening admin routes directly
  assert.equal((await openFile(other, order.id)).status, 403);
  assert.ok((await call("PATCH", `/orders/${order.id}/cancel`, { cookie: other })).status >= 403);
  assert.ok((await setStatus(student, order.id, "Ready")).status >= 403);
  for (const cookie of ["", student, owner]) {
    assert.ok([401, 403].includes((await call("POST", "/admin/shops", { cookie, body: {} })).status));
  }
  // a login made with "alg: none" and no signature
  const part = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const fake = `token=${part({ alg: "none", typ: "JWT" })}.${part({ id: order.id, role: "admin" })}.`;
  assert.equal((await call("GET", "/auth/me", { cookie: fake })).status, 401);

  // guessing a password: the 11th try is blocked
  const tries = [];
  for (let i = 0; i < 11; i++) {
    tries.push((await call("POST", "/auth/login", { body: { email: "victim@example.com", password: `guess${i}` } })).status);
  }
  assert.deepEqual([tries[9], tries[10]], [401, 429]);
});

test("sending many orders at once cannot pass the limit of 3", async () => {
  const shop = await makeShop();
  const student = await loginAs("student");
  const replies = await Promise.all(Array.from({ length: 8 }, () => placeOrder(student, shop._id)));
  const placed = replies.filter((r) => r.status === 201).length;
  assert.ok(placed >= 1 && placed <= 3, `${placed} orders were placed`);
  assert.equal((await Shop.findById(shop._id)).activeOrders, placed);
});

test("errors are JSON and show no file paths", async () => {
  const student = await loginAs("student");
  assert.equal((await call("PATCH", "/auth/me", { cookie: student, body: { name: "x".repeat(200000) } })).status, 413);
  await User.deleteOne({ role: "student", _id: (await call("GET", "/auth/me", { cookie: student })).body.id });
  assert.equal((await call("PATCH", "/auth/me", { cookie: student, body: { name: "Gone" } })).status, 401);
  assert.equal((await call("PATCH", "/orders/not-an-id/cancel", { cookie: student })).status, 400);
  assert.deepEqual((await call("GET", "/nothing")).body, { message: "Not found" });
});
