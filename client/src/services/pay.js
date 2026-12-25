import { api } from "./api.js";

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = resolve;
    script.onerror = () => reject(new Error("The payment window could not load. Please try again."));
    document.body.appendChild(script);
  });
}

// Opens the Razorpay window. The backend checks the result, not this file.
// Returns true if paid, or false if the student closed the window.
export async function payForOrder(orderId) {
  const details = await api(`/orders/${orderId}/payment`);
  await loadRazorpay();

  return new Promise((resolve, reject) => {
    new window.Razorpay({
      ...details,
      name: "PrintQ",
      handler: (result) =>
        api(`/orders/${orderId}/payment`, { method: "POST", body: result }).then(() => resolve(true), reject),
      modal: { ondismiss: () => resolve(false) },
    }).open();
  });
}
