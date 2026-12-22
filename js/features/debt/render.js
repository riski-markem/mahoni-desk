'use strict';

function renderDebts() {
  var all = debtTransactions();
  var index = indexShifts(getData().shifts);
  var filter = byId('debtFilter').value;
  var rows = all.filter(function (trx) {
    var remaining = debtRemaining(trx);
    if (filter === 'UNPAID') return remaining > 0;
    if (filter === 'PAID') return remaining === 0;
    return true;
  });

  var range = debtPeriodRange();
  var unpaidByName = Object.create(null);
  var unpaidTotal = 0;
  var paidTotal = 0;
  all.forEach(function (trx) {
    var remaining = debtRemaining(trx);
    paidTotal += debtPaidAmount(trx);
    if (remaining < 1) return;
    var label = debtorLabel(trx);
    unpaidByName[label] = (unpaidByName[label] || 0) + remaining;
    unpaidTotal += remaining;
  });
  var names = Object.keys(unpaidByName).sort();
  var periodLines = range
    ? summaryLine('Periode', periodLabel(range)) +
      summaryLine('Hutang tercatat', formatRupiah(unpaidTotal + paidTotal)) +
      summaryLine('Sudah dibayar', formatRupiah(paidTotal))
    : '';
  byId('debtTotal').innerHTML = periodLines + (names.length
    ? names.map(function (name) { return summaryLine(name, formatRupiah(unpaidByName[name])); }).join('') +
      summaryLine('Total belum lunas', formatRupiah(unpaidTotal), true)
    : '') + (unpaidTotal > 0
    ? '<button type="button" class="btn btn-small btn-primary" style="margin-top: 10px" onclick="openBulkSalaryDeduction()">Potong Gaji Massal</button>'
    : '');

  byId('debtBody').innerHTML = rows.length
    ? rows.map(function (trx) {
        var remaining = debtRemaining(trx);
        var paid = debtPaidAmount(trx);
        var badge = remaining === 0
          ? '<span class="badge badge-success">Lunas</span>'
          : paid > 0
            ? '<span class="badge badge-warning">Sebagian</span>'
            : '<span class="badge badge-danger">Belum lunas</span>';
        var amountNote = remaining > 0 && paid > 0 ? '<br><small>Sisa ' + formatRupiah(remaining) + '</small>' : '';
        var historyButton = trx.debtPayments && trx.debtPayments.length
          ? ' <button type="button" class="btn btn-small btn-ghost" onclick="openDebtHistory(\'' + safeId(trx.memberId) + '\')">Riwayat</button>'
          : '';
        var action = remaining === 0
          ? formatDateOnly(trx.paidAt) + historyButton
          : '<button type="button" class="btn btn-small btn-primary" onclick="openDebtPayment(\'' + safeId(trx.memberId) + '\')">Bayar</button>' + historyButton;
        return '<tr>' +
          '<td>' + escapeHtml(trx.debtorName) + debtorSubline(trx) + '</td>' +
          '<td>' + formatDateTime(trx.timestamp) + '</td>' +
          '<td>' + shiftLabelOf(trx.shiftId, index) + '</td>' +
          '<td class="num">' + formatRupiah(trx.totalAmount) + amountNote + '</td>' +
          '<td>' + badge + '</td>' +
          '<td>' + action + '</td>' +
          '</tr>';
      }).join('')
    : '<tr><td colspan="6" class="empty">' + (range ? 'Tidak ada hutang pada periode ini.' : 'Tidak ada data hutang.') + '</td></tr>';
}
