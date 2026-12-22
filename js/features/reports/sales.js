'use strict';

function exportSalesCSV() {
  var range = currentReportRange();
  var selected = indexShifts(shiftsForReportDate());
  var rows = [];
  getData().transactions.forEach(function (trx) {
    var shift = selected.get(trx.shiftId);
    if (!shift) return;
    trx.items.forEach(function (line) {
      rows.push([
        formatDateTime(trx.timestamp),
        trx.id,
        shift ? 'Shift ' + shift.shiftNumber : '',
        shift ? shift.cashierName : '',
        PAYMENT_LABELS[trx.paymentMethod] || trx.paymentMethod,
        line.type === 'COOP' ? 'Koperasi' : 'Titipan',
        line.name,
        line.price,
        line.qty,
        line.price * line.qty,
        typeof line.cost === 'number' ? line.cost : '',
        typeof line.cost === 'number' ? (line.price - line.cost) * line.qty : '',
        trx.debtorName || ''
      ]);
    });
  });
  if (!rows.length) {
    showToast('Tidak ada transaksi pada periode ini.', true);
    return;
  }
  var fileSuffix = range.single ? range.from : range.from + '_sd_' + range.to;
  var sheetName = range.single ? 'Penjualan ' + range.from : 'Penjualan ' + range.from.slice(5) + ' sd ' + range.to.slice(5);
  exportXLSX('mahoni-penjualan-' + fileSuffix + '.xlsx', sheetName, [
    { header: 'Waktu', width: 19 },
    { header: 'ID Transaksi', width: 24 },
    { header: 'Shift', width: 10 },
    { header: 'Kasir', width: 16 },
    { header: 'Metode Bayar', width: 15 },
    { header: 'Jenis', width: 12 },
    { header: 'Barang', width: 30 },
    { header: 'Harga', width: 14, type: 'money' },
    { header: 'Qty', width: 8, type: 'count', total: true },
    { header: 'Subtotal', width: 16, type: 'money', total: true },
    { header: 'Modal / Harga Setor', width: 19, type: 'money' },
    { header: 'Laba Koperasi', width: 16, type: 'money', total: true },
    { header: 'Pembeli', width: 20 }
  ], rows);
}
