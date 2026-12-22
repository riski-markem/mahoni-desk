'use strict';

const CONSIGN_MARGIN_PERCENT = 10;

function consignCoopShare(price) {
  return Math.round(price * CONSIGN_MARGIN_PERCENT / 100);
}

function consignRemaining(item) {
  return Math.max(0, item.initialQty - item.soldQty - item.returnedQty);
}

function isConsignSellable(item) {
  return item.status !== 'RETURNED' && consignRemaining(item) > 0;
}

var showDepositorArchive = false;

function consignUnpaidQty(item) {
  if (typeof item.costPrice !== 'number') return 0;
  return Math.max(0, item.soldQty - (item.paidQty || 0));
}

function consignSalesIndex(transactions = getData().transactions) {
  const sales = new Map();
  for (const trx of transactions) {
    for (const line of trx.items || []) {
      if (line.type !== 'CONSIGNMENT') continue;
      const row = sales.get(line.refId) || { qty: 0, revenue: 0, cost: 0, knownQty: 0 };
      row.qty += line.qty;
      row.revenue += line.qty * line.price;
      if (typeof line.cost === 'number') {
        row.cost += line.qty * line.cost;
        row.knownQty += line.qty;
      }
      sales.set(line.refId, row);
    }
  }
  return sales;
}

function consignPaidAmount(item) {
  const paidQty = Math.min(item.soldQty, item.paidQty || 0);
  let qty = 0;
  let amount = 0;
  for (const payment of item.payments || []) {
    qty += payment.qty;
    amount += payment.amount;
  }
  const unit = item.costPrice || 0;
  if (qty > paidQty) return paidQty * unit;
  return amount + (paidQty - qty) * unit;
}

function consignBalance(item, sales) {
  const row = sales.get(item.id);
  const unit = item.costPrice || 0;
  const useHistory = row && row.qty <= item.soldQty;
  const revenue = useHistory
    ? row.revenue + (item.soldQty - row.qty) * item.price
    : item.soldQty * item.price;
  const cost = useHistory
    ? row.cost + (item.soldQty - row.knownQty) * unit
    : item.soldQty * unit;
  const paid = consignPaidAmount(item);
  const owed = consignUnpaidQty(item) ? Math.max(0, cost - paid) : 0;
  return { revenue, cost, paid, owed, profit: revenue - cost };
}

function consignOwed(item, sales = consignSalesIndex()) {
  return consignBalance(item, sales).owed;
}

function isConsignSettled(item) {
  return !isConsignSellable(item) && consignUnpaidQty(item) === 0;
}

function consignPaymentBadge(item) {
  if (consignUnpaidQty(item) > 0) return '<span class="badge badge-warning">Belum dibayar</span>';
  if (item.soldQty > 0) return '<span class="badge badge-success">Lunas</span>';
  return '';
}
