'use strict';

function renderReports() {
  const range = currentReportRange();
  const shifts = shiftsForReportDate();
  const totalsByShift = totalsForShifts(shifts.map(shift => shift.id));
  const summary = emptyShiftTotals();
  let cashDifference = 0;
  let hasClosedShift = false;

  const rows = shifts.map(shift => {
    const totals = totalsByShift.get(shift.id);
    for (const key of Object.keys(summary)) summary[key] += totals[key];
    if (shift.status === 'CLOSED') {
      cashDifference += shift.cashDiff || 0;
      hasClosedShift = true;
    }
    const date = range.single ? '' : ' · ' + formatDateOnly(shift.openedAt).slice(0, 5);
    const badge = shift.status === 'OPEN' ? ' <span class="badge badge-success">Aktif</span>' : '';
    return '<tr>' +
      '<td>Shift ' + shift.shiftNumber + date + badge + '</td>' +
      '<td>' + escapeHtml(shift.cashierName) + '</td>' +
      '<td class="num">' + formatRupiah(totals.cash) + '</td>' +
      '<td class="num">' + formatRupiah(totals.qr) + '</td>' +
      '<td class="num">' + formatRupiah(totals.hutang) + '</td>' +
      '<td class="num">' + formatRupiah(totals.coop) + '</td>' +
      '<td class="num">' + formatRupiah(totals.consignment) + '</td>' +
      '<td class="num">' + formatRupiah(totals.total) + '</td>' +
      '</tr>';
  });

  byId('shiftReportBody').innerHTML = rows.length
    ? rows.join('')
    : '<tr><td colspan="8" class="empty">Tidak ada shift pada periode ini.</td></tr>';

  byId('dailySummary').innerHTML =
    infoCard('Periode', periodLabel(range)) +
    infoCard('Total penjualan', formatRupiah(summary.total)) +
    infoCard('Cash', formatRupiah(summary.cash)) +
    infoCard('Transfer / QR', formatRupiah(summary.qr)) +
    infoCard('Hutang', formatRupiah(summary.hutang)) +
    (summary.debtCash > 0 ? infoCard('Bayar hutang (cash)', formatRupiah(summary.debtCash)) : '') +
    infoCard('Omzet koperasi', formatRupiah(summary.coop)) +
    infoCard('Modal terjual', formatRupiah(summary.coopCost)) +
    infoCard('Laba koperasi', signedRupiah(summary.coopProfit)) +
    (summary.coopNoCost > 0 ? infoCard('Omzet tanpa modal', formatRupiah(summary.coopNoCost)) : '') +
    infoCard('Omzet titipan', formatRupiah(summary.consignment)) +
    infoCard('Untung titipan', formatRupiah(summary.consignProfit)) +
    infoCard('Hak penitip', formatRupiah(summary.consignPayable)) +
    infoCard('Total pendapatan koperasi', signedRupiah(summary.coopProfit + summary.consignProfit)) +
    infoCard('Jumlah transaksi', String(summary.count)) +
    infoCard('Selisih kas', hasClosedShift ? signedRupiah(cashDifference) : '-');
}

var PAYMENT_LABELS = { CASH: 'Cash', QR: 'Transfer / QR', HUTANG: 'Hutang' };
var CONSIGN_STATUS_LABELS = { ACTIVE: 'Aktif', CARRIED_OVER: 'Ditinggal', RETURNED: 'Diambil' };
