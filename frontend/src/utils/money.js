// Match the backend's ROUND_HALF_UP rule for positive litres and INR rates.
export function deliveryPaise(milk, rate) {
  const litres = Number(milk);
  const price = Number(rate);
  if (!Number.isFinite(litres) || !Number.isFinite(price) || litres < 0 || price < 0) return 0;
  const millilitres = BigInt(Math.round(litres * 1000));
  const ratePaise = BigInt(Math.round(price * 100));
  return Number((millilitres * ratePaise + 500n) / 1000n);
}

export function deliveryAmount(milk, rate) {
  return deliveryPaise(milk, rate) / 100;
}
