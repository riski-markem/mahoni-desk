'use strict';

function getActiveShift() {
  return getData().shifts.find(function (shift) {
    return shift.status === 'OPEN';
  }) || null;
}

function findShift(id) {
  return findRecord('shifts', id);
}

function emptyShiftTotals() {
  return { cash: 0, qr: 0, hutang: 0, coop: 0, coopCost: 0, coopProfit: 0, coopNoCost: 0, consignment: 0, consignPayable: 0, consignProfit: 0, total: 0, count: 0, debtCash: 0 };
}

function indexShifts(shifts) {
  var index = new Map();
  shifts.forEach(function (shift) {
    if (!index.has(shift.id)) index.set(shift.id, shift);
  });
  return index;
}

function shiftTotals(shiftId) {
  return totalsForShifts([shiftId]).get(shiftId);
}

function totalsForShifts(ids) {
  var grouped = new Map();
  ids.forEach(function (id) { grouped.set(id, emptyShiftTotals()); });
  if (!grouped.size) return grouped;
  getData().transactions.forEach(function (trx) {
    if (trx.paymentMethod === 'HUTANG' && trx.debtPayments) {
      trx.debtPayments.forEach(function (pay) {
        var received = grouped.get(pay.shiftId);
        if (received && pay.method === 'CASH' && !pay.voidedAt) received.debtCash += pay.amount;
      });
    }
    var totals = grouped.get(trx.shiftId);
    if (!totals) return;
    totals.count += 1;
    totals.total += trx.totalAmount;
    if (trx.paymentMethod === 'CASH') totals.cash += trx.totalAmount;
    else if (trx.paymentMethod === 'QR') totals.qr += trx.totalAmount;
    else if (trx.paymentMethod === 'HUTANG') totals.hutang += trx.totalAmount;
    trx.items.forEach(function (line) {
      var value = line.price * line.qty;
      if (line.type === 'COOP') {
        totals.coop += value;
        if (typeof line.cost === 'number') {
          totals.coopCost += line.cost * line.qty;
          totals.coopProfit += (line.price - line.cost) * line.qty;
        } else {
          totals.coopNoCost += value;
        }
        return;
      }
      totals.consignment += value;
      if (typeof line.cost === 'number') {
        totals.consignPayable += line.cost * line.qty;
        totals.consignProfit += (line.price - line.cost) * line.qty;
      }
    });
  });
  return grouped;
}

function expectedCash(shift, totals) {
  return shift.openingCash + totals.cash + (totals.debtCash || 0);
}
