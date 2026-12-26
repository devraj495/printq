const Order = require("../models/Order");

// Days start at midnight in India, not in the server's own time zone.
const ZONE = "+05:30";
const DAY = 24 * 60 * 60 * 1000;

const dayKey = (time) => new Date(time + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10); // "2026-12-26"
const midnight = (key) => new Date(`${key}T00:00:00${ZONE}`);

// "7" and "30" are days, "12m" is the last 12 months. Returns every day or month
// in the range, so a day with no sales still appears as 0.
function getRange(range) {
  const today = dayKey(Date.now());
  if (range === "12m") {
    const [year, month] = today.split("-").map(Number);
    const keys = Array.from({ length: 12 }, (_, i) =>
      new Date(Date.UTC(year, month - 12 + i, 1)).toISOString().slice(0, 7)
    );
    return { keys, from: midnight(`${keys[0]}-01`), format: "%Y-%m" };
  }
  const days = range === "30" ? 30 : 7;
  const start = midnight(today).getTime() - (days - 1) * DAY;
  const keys = Array.from({ length: days }, (_, i) => dayKey(start + i * DAY));
  return { keys, from: new Date(start), before: new Date(start - days * DAY), format: "%Y-%m-%d" };
}

// Only paid orders count as sales. Refunded orders are left out.
// Orders made before "paidAt" existed use the time of their last change.
function paidOrders(shopId, from, to = new Date()) {
  return [
    { $match: { shopId, paymentStatus: "paid" } },
    { $addFields: { day: { $ifNull: ["$paidAt", "$updatedAt"] }, extra: { $ifNull: ["$finishingPrice", 0] } } },
    { $match: { day: { $gte: from, $lte: to } } },
  ];
}

const sums = {
  sales: { $sum: "$price" },
  orders: { $sum: 1 },
  pages: { $sum: { $multiply: ["$pages", "$copies"] } },
};
const nothing = { sales: 0, orders: 0, pages: 0 };

async function getTotals(shopId, from, to) {
  const [row] = await Order.aggregate([...paidOrders(shopId, from, to), { $group: { _id: null, ...sums } }]);
  return row ? { sales: row.sales, orders: row.orders, pages: row.pages } : nothing;
}

async function getSales(shopId, rangeName) {
  const { keys, from, before, format } = getRange(rangeName);

  const [today, totals, previous, rows, [parts], outcomes] = await Promise.all([
    getTotals(shopId, midnight(dayKey(Date.now()))),
    getTotals(shopId, from),
    before ? getTotals(shopId, before, new Date(from.getTime() - 1)) : null,
    Order.aggregate([
      ...paidOrders(shopId, from),
      { $group: { _id: { $dateToString: { date: "$day", format, timezone: ZONE } }, ...sums } },
    ]),
    Order.aggregate([
      ...paidOrders(shopId, from),
      {
        $group: {
          _id: null,
          bw: { $sum: { $cond: ["$colour", 0, { $subtract: ["$price", "$extra"] }] } },
          colour: { $sum: { $cond: ["$colour", { $subtract: ["$price", "$extra"] }, 0] } },
          spiral: { $sum: { $cond: [{ $eq: ["$finishing", "spiral"] }, "$extra", 0] } },
          lamination: { $sum: { $cond: [{ $eq: ["$finishing", "lamination"] }, "$extra", 0] } },
        },
      },
    ]),
    Order.aggregate([
      { $match: { shopId, createdAt: { $gte: from }, status: { $ne: "Awaiting payment" } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  const byKey = Object.fromEntries(rows.map(({ _id, ...row }) => [_id, row]));
  return {
    today,
    totals,
    previous,
    series: keys.map((key) => ({ key, ...(byKey[key] || nothing) })),
    breakdown: [
      { name: "Black and white printing", amount: parts?.bw || 0 },
      { name: "Colour printing", amount: parts?.colour || 0 },
      { name: "Spiral binding", amount: parts?.spiral || 0 },
      { name: "Lamination", amount: parts?.lamination || 0 },
    ],
    outcomes: outcomes.map((o) => ({ status: o._id, count: o.count })),
  };
}

// A cell that starts with = + - or @ could run as a formula in Excel, so it gets a quote in front.
function csvCell(value) {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

async function getSalesCsv(shopId, rangeName) {
  const { from } = getRange(rangeName);
  const orders = await Order.aggregate([
    ...paidOrders(shopId, from),
    { $sort: { day: 1 } },
    { $lookup: { from: "users", localField: "studentId", foreignField: "_id", as: "student" } },
  ]);
  const rows = orders.map((o) => [
    o.token, dayKey(o.day.getTime()), o.student[0]?.name, o.pages, o.copies,
    o.colour ? "Colour" : "Black and white", o.paperSize || "A4", o.finishing || "none",
    o.price, o.razorpayPaymentId ? "Online" : "Counter",
  ]);
  const head = ["Token", "Paid on", "Student", "Pages", "Copies", "Print", "Paper", "Finishing", "Amount (Rs)", "Payment"];
  return [head, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}

module.exports = { getSales, getSalesCsv };
