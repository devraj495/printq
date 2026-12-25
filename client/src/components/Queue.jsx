// Shows how full a shop is, like a stack of paper: 18 of 20.
export default function Queue({ shop }) {
  const percent = Math.min(100, (shop.activeOrders / shop.orderLimit) * 100);
  return (
    <div className="queue">
      <div className="track">
        <div className={percent >= 80 ? "fill busy" : "fill"} style={{ width: `${percent}%` }} />
      </div>
      <span>{shop.activeOrders} of {shop.orderLimit} in queue</span>
    </div>
  );
}
