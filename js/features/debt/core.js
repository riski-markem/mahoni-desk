'use strict';

function debtPeriodRange() {
  const periodInput = byId('debtPeriod');
  const period = periodInput ? periodInput.value : 'ALL';
  if (period !== 'WEEK' && period !== 'MONTH') return null;
  const dateInput = byId('debtDate');
  return periodRange(period, dateInput && dateInput.value ? dateInput.value : todayDate());
}

function debtTransactions() {
  const range = debtPeriodRange();
  return getData().transactions.filter(function (trx) {
    if (trx.paymentMethod !== 'HUTANG') return false;
    if (!range) return true;
    const day = trx.timestamp.slice(0, 10);
    return day >= range.from && day <= range.to;
  }).sort(function (a, b) {
    return a.timestamp < b.timestamp ? 1 : -1;
  });
}

function shiftLabelOf(shiftId, index) {
  const shift = index ? index.get(shiftId) : findShift(shiftId);
  return shift ? 'Shift ' + shift.shiftNumber : '-';
}

function debtorLabel(trx) {
  return trx.memberNo ? trx.debtorName + ' · ' + trx.memberNo : trx.debtorName;
}

function debtorSubline(trx) {
  const parts = [trx.memberNo, trx.debtorNote].filter(Boolean);
  return parts.length ? '<br><small>' + escapeHtml(parts.join(' · ')) + '</small>' : '';
}

var DEBT_METHOD_LABELS = { CASH: 'Cash', POTONG_GAJI: 'Potong Gaji' };
var debtPayState = null;
var debtHistState = null;

function debtPaidAmount(trx) {
  if (trx.debtStatus === 'LUNAS') return trx.totalAmount;
  return Math.min(trx.totalAmount, Math.max(0, Number(trx.paidAmount) || 0));
}

function debtRemaining(trx) {
  return trx.totalAmount - debtPaidAmount(trx);
}

function memberOpenDebts(memberId) {
  return getData().transactions.filter(function (trx) {
    return trx.paymentMethod === 'HUTANG' && trx.memberId === memberId && debtRemaining(trx) > 0;
  }).sort(function (a, b) {
    return a.timestamp < b.timestamp ? -1 : 1;
  });
}

function sumRemaining(rows) {
  return rows.reduce(function (sum, trx) { return sum + debtRemaining(trx); }, 0);
}

function allocateDebtPayment(rows, amount, method, shift, note, at) {
  let unallocated = amount;
  const updatedDebts = [];

  for (const trx of rows) {
    if (unallocated < 1) break;
    const applied = Math.min(unallocated, debtRemaining(trx));
    const payment = { at, amount: applied, method };
    if (shift) payment.shiftId = shift.id;
    if (note) payment.note = note;
    trx.debtPayments = (trx.debtPayments || []).concat(payment);
    trx.paidAmount = debtPaidAmount(trx) + applied;
    if (debtRemaining(trx) === 0) {
      trx.debtStatus = 'LUNAS';
      trx.paidAt = at;
    }
    unallocated -= applied;
    updatedDebts.push(trx);
  }
  return updatedDebts;
}

function debtPaymentTime() {
  const now = new Date();
  const iso = toLocalISO(now);
  return iso.slice(0, 19) + '.' + pad(now.getMilliseconds(), 3) + iso.slice(19);
}

function debtPaymentKey(pay) {
  return JSON.stringify([pay.at, pay.method, pay.shiftId || '', pay.note || '', pay.voidedAt || '']);
}

function groupOpenDebts(transactions) {
  const groups = new Map();
  for (const trx of transactions) {
    if (trx.paymentMethod !== 'HUTANG' || debtRemaining(trx) < 1) continue;
    if (!groups.has(trx.memberId)) groups.set(trx.memberId, []);
    groups.get(trx.memberId).push(trx);
  }
  for (const rows of groups.values()) rows.sort((a, b) => a.timestamp < b.timestamp ? -1 : 1);
  return groups;
}

function debtSnapshot(member, rows) {
  return JSON.stringify([member.memberNo, member.name, member.foundation,
    rows.map(row => [row.id, debtRemaining(row)])]);
}
