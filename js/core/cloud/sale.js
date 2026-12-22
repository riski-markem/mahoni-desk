'use strict';

function prepareSale(trx, synced, model) {
  const { clean, same } = model;
  const shift = synced.shifts[trx.shiftId];
  const member = synced.members[trx.memberId];
  const debt = trx.paymentMethod === 'HUTANG';
  const changes = [];
  const seen = new Set();
  const validAmount = value => Number.isSafeInteger(value) && value >= 0;
  if (!shift || shift.status !== 'OPEN' || synced.transactions[trx.id]) return null;
  if (!['CASH', 'QR', 'HUTANG'].includes(trx.paymentMethod) || !trx.items.length) return null;
  if (debt && (!member || member.status === 'INACTIVE' || member.memberNo !== trx.memberNo)) return null;

  let total = 0;
  for (const line of trx.items) {
    const { type, refId, qty, price, cost } = line;
    if (!['COOP', 'CONSIGNMENT'].includes(type) || seen.has(refId)) return null;
    if (!validAmount(qty) || !qty || !validAmount(price) || (cost != null && !validAmount(cost))) return null;
    seen.add(refId);
    const coop = type === 'COOP';
    const collection = coop ? 'cooperativeProducts' : 'consignmentItems';
    const before = synced[collection][refId];
    if (!before || before.price !== price) return null;
    const after = { ...before };
    if (coop) {
      if (before.name !== line.name || before.cost !== cost || !validAmount(before.stock) || before.stock < qty) return null;
      after.stock -= qty;
    } else {
      if (before.itemName !== line.name || before.costPrice !== cost) return null;
      if (![before.initialQty, before.soldQty, before.returnedQty].every(validAmount)) return null;
      if (!isConsignSellable(before) || consignRemaining(before) < qty) return null;
      after.soldQty += qty;
      if (after.status === 'CARRIED_OVER') after.carriedOverQty = consignRemaining(after);
    }
    changes.push({ collection, refId, before, after });
    total += qty * price;
  }

  if (!validAmount(total) || total !== trx.totalAmount) return null;
  if (trx.paymentMethod === 'CASH' && (!validAmount(trx.cashReceived) || trx.cashReceived < total ||
      trx.changeAmount !== trx.cashReceived - total)) return null;
  const sale = clean(trx);

  function creditAvailable(current) {
    if (!current.members || !same(current.members[trx.memberId], member)) return false;
    if (!member.limit) return true;
    let balance = member.limit - total;
    for (const row of Object.values(current.transactions || {})) {
      if (row.memberId === trx.memberId && row.paymentMethod === 'HUTANG') balance -= debtRemaining(row);
    }
    return validAmount(balance);
  }

  return function applySale(current) {
    if (!current || !current.shifts || !same(current.shifts[trx.shiftId], shift)) return;
    if (current.transactions && current.transactions[trx.id]) return;
    if (debt && !creditAvailable(current)) return;
    for (const { collection, refId, before } of changes) {
      if (!current[collection] || !same(current[collection][refId], before)) return;
    }
    for (const { collection, refId, after } of changes) current[collection][refId] = after;
    if (!current.transactions) current.transactions = {};
    current.transactions[trx.id] = sale;
    return current;
  };
}
