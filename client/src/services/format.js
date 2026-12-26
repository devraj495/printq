export const rupees = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
export const count = (n, word, many = `${word}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? word : many}`;

export const day = (date) => new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
export const time = (date) => new Date(date).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

const finishingNames = { spiral: "spiral binding", lamination: "lamination" };

export function describe(o) {
  return [
    count(o.pages, "page"),
    count(o.copies, "copy", "copies"),
    o.paperSize || "A4",
    o.colour ? "colour" : "black and white",
    `${o.sides}-sided`,
    finishingNames[o.finishing],
  ].filter(Boolean).join(", ");
}

export const payLabel = (o) =>
  ({ paid: "Paid", "refund pending": "Refund on the way", refunded: "Refunded" })[o.paymentStatus] ||
  (["Cancelled", "Rejected", "Not collected"].includes(o.status) ? "Not paid" : o.razorpayOrderId ? "Not paid yet" : "Pay at the counter");
