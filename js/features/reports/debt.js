'use strict';

function debtMethodSummary(trx) {
  var totals = {};
  (trx.debtPayments || []).forEach(function (pay) {
    if (pay.voidedAt) return;
    totals[pay.method] = (totals[pay.method] || 0) + pay.amount;
  });
  return Object.keys(totals).map(function (method) {
    return (DEBT_METHOD_LABELS[method] || method) + ' ' + formatRupiah(totals[method]);
  }).join(', ');
}

function exportDebtCSV() {
  var index = indexShifts(getData().shifts);
  var list = debtTransactions();
  var rows = list.map(function (trx) {
    var remaining = debtRemaining(trx);
    var paid = debtPaidAmount(trx);
    return [
      trx.debtorName,
      trx.memberNo || '',
      trx.debtorNote || '',
      formatDateTime(trx.timestamp),
      shiftLabelOf(trx.shiftId, index),
      trx.totalAmount,
      paid,
      remaining,
      remaining === 0 ? 'Lunas' : paid > 0 ? 'Sebagian' : 'Belum Lunas',
      remaining === 0 && trx.paidAt ? formatDateTime(trx.paidAt) : '',
      debtMethodSummary(trx)
    ];
  });
  if (!rows.length) {
    showToast('Belum ada data hutang.', true);
    return;
  }
  var payments = [];
  list.forEach(function (trx) {
    (trx.debtPayments || []).forEach(function (pay) {
      payments.push([
        formatDateTime(pay.at),
        trx.debtorName,
        trx.memberNo || '',
        trx.id,
        DEBT_METHOD_LABELS[pay.method] || pay.method,
        pay.amount,
        pay.shiftId ? shiftLabelOf(pay.shiftId, index) : '',
        pay.note || '',
        pay.voidedAt ? 'Dibatalkan' : 'Berlaku',
        pay.voidedAt ? formatDateTime(pay.voidedAt) : '',
        pay.voidedAt ? 0 : pay.amount,
        pay.at
      ]);
    });
  });
  payments.sort(function (a, b) { return a[11] < b[11] ? -1 : a[11] > b[11] ? 1 : 0; });
  var sheets = [{
    name: 'Hutang',
    columns: [
      { header: 'Nama', width: 24 },
      { header: 'No. Member', width: 14 },
      { header: 'Catatan', width: 26 },
      { header: 'Tanggal', width: 19 },
      { header: 'Shift', width: 10 },
      { header: 'Nominal', width: 16, type: 'money', total: true },
      { header: 'Sudah Dibayar', width: 16, type: 'money', total: true },
      { header: 'Sisa Hutang', width: 16, type: 'money', total: true },
      { header: 'Status', width: 14 },
      { header: 'Tanggal Lunas', width: 19 },
      { header: 'Cara Bayar', width: 34 }
    ],
    rows: rows
  }];
  if (payments.length) {
    sheets.push({
      name: 'Pembayaran',
      columns: [
        { header: 'Waktu Bayar', width: 19 },
        { header: 'Nama', width: 24 },
        { header: 'No. Member', width: 14 },
        { header: 'ID Transaksi', width: 24 },
        { header: 'Cara Bayar', width: 14 },
        { header: 'Nominal', width: 16, type: 'money' },
        { header: 'Diterima di Shift', width: 16 },
        { header: 'Catatan', width: 26 },
        { header: 'Status', width: 14 },
        { header: 'Waktu Batal', width: 19 },
        { header: 'Nominal Berlaku', width: 16, type: 'money', total: true }
      ],
      rows: payments.map(function (row) { return row.slice(0, 11); })
    });
  }
  exportWorkbook('mahoni-hutang-' + todayDate() + '.xlsx', sheets);
}
