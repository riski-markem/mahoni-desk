'use strict';

function lastClosedShift() {
  return getData().shifts.filter(function (shift) {
    return shift.status === 'CLOSED' && shift.closedAt;
  }).sort(function (a, b) {
    return a.closedAt < b.closedAt ? 1 : -1;
  })[0] || null;
}

function renderHandoverInfo() {
  var node = byId('handoverInfo');
  var previous = lastClosedShift();
  if (!previous || typeof previous.physicalCash !== 'number') {
    node.hidden = true;
    node.innerHTML = '';
    return;
  }
  node.hidden = false;
  node.innerHTML =
    summaryLine('Serah terima dari', 'Shift ' + previous.shiftNumber + ' · ' + previous.cashierName) +
    summaryLine('Ditutup', formatDateTime(previous.closedAt)) +
    summaryLine('Uang fisik di laci', formatRupiah(previous.physicalCash), true) +
    (previous.cashDiff ? summaryLine('Selisih kas shift itu', signedRupiah(previous.cashDiff)) : '') +
    (previous.handoverNote ? summaryLine('Catatan', previous.handoverNote) : '');
  if (byId('openingCash').value === '' && !byId('openShiftPanel').dataset.dirty) setMoney('openingCash', previous.physicalCash);
}

function renderShiftPanel() {
  var shift = getActiveShift();
  byId('openShiftPanel').hidden = !!shift;
  byId('activeShiftPanel').hidden = !shift;
  if (!shift) {
    renderHandoverInfo();
    return;
  }

  var totals = shiftTotals(shift.id);
  byId('activeShiftInfo').innerHTML =
    infoCard('Kasir', shift.cashierName) +
    infoCard('Shift', 'Shift ' + shift.shiftNumber) +
    infoCard('Dibuka', formatDateTime(shift.openedAt)) +
    infoCard('Modal awal', formatRupiah(shift.openingCash));

  byId('closeSummary').innerHTML =
    summaryLine('Transaksi', String(totals.count)) +
    summaryLine('Cash', formatRupiah(totals.cash)) +
    summaryLine('Transfer / QR', formatRupiah(totals.qr)) +
    summaryLine('Hutang', formatRupiah(totals.hutang)) +
    summaryLine('Total omzet', formatRupiah(totals.total), true) +
    (totals.debtCash ? summaryLine('Bayar hutang (cash)', formatRupiah(totals.debtCash)) : '') +
    summaryLine('Uang tunai seharusnya (modal + cash' + (totals.debtCash ? ' + bayar hutang' : '') + ')', formatRupiah(expectedCash(shift, totals)), true);

  updateCloseDiff(totals);
}
