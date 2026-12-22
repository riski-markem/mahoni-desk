'use strict';

function memberUnpaidTotal(memberId) {
  let total = 0;
  getData().transactions.forEach(function (trx) {
    if (trx.paymentMethod === 'HUTANG' && trx.memberId === memberId) total += debtRemaining(trx);
  });
  return total;
}

function unpaidByMember(transactions) {
  const sums = new Map();
  transactions.forEach(function (trx) {
    if (trx.paymentMethod !== 'HUTANG') return;
    const remaining = debtRemaining(trx);
    if (remaining < 1) return;
    const previous = sums.has(trx.memberId) ? sums.get(trx.memberId) : 0;
    sums.set(trx.memberId, previous + remaining);
  });
  return sums;
}

function memberRemainingLimit(member, unpaid) {
  if (!member || !member.limit) return null;
  const balance = unpaid === undefined ? memberUnpaidTotal(member.id) : unpaid;
  return Math.max(0, member.limit - balance);
}
