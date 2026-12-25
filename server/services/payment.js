const crypto = require("crypto");
const Razorpay = require("razorpay");

// Online payment is used only when both keys are in .env.
// Without them, the student pays at the counter.
function isOnline() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

function client() {
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
}

const paise = (rupees) => Math.round(rupees * 100); // Razorpay counts in paise

async function startPayment(price, token) {
  const payment = await client().orders.create({
    amount: paise(price),
    currency: "INR",
    receipt: token,
    payment_capture: 1,
  });
  return payment.id;
}

// Razorpay signs "orderId|paymentId" with our secret. We make the same signature
// and compare. A browser cannot fake it, because it never sees the secret.
function isRealPayment(razorpayOrderId, paymentId, signature) {
  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpayOrderId}|${paymentId}`)
    .digest();
  const received = Buffer.from(signature, "hex");
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}

function refund(paymentId, price) {
  return client().payments.refund(paymentId, { amount: paise(price) });
}

module.exports = { isOnline, startPayment, isRealPayment, refund, paise };
