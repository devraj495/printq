// All prices are worked out here, so there is only one place to check.
// A price of 0 means the shop does not offer that choice.

function ratePerPage(shop, { colour, paperSize }) {
  if (paperSize === "A3") return colour ? shop.a3ColourPrice : shop.a3BwPrice;
  return colour ? shop.colourPrice : shop.bwPrice;
}

function isOffered(shop, choice) {
  if (!ratePerPage(shop, choice)) return false;
  if (choice.finishing === "spiral") return shop.spiralPrice > 0;
  if (choice.finishing === "lamination") return shop.laminationPrice > 0;
  return true;
}

function calculatePrice(shop, choice) {
  const { pages, copies, finishing } = choice;
  const printing = pages * copies * ratePerPage(shop, choice);

  let finishingPrice = 0;
  if (finishing === "spiral") finishingPrice = shop.spiralPrice * copies; // one binding for each copy
  if (finishing === "lamination") finishingPrice = shop.laminationPrice * pages * copies; // every sheet

  return { price: printing + finishingPrice, finishingPrice };
}

module.exports = { isOffered, calculatePrice };
