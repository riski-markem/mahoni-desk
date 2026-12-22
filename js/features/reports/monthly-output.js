'use strict';

function printMonthlyReport() {
  var data = monthlyReportData();
  if (!data.totals.count) {
    showToast('Tidak ada transaksi pada bulan ini.', true);
    return;
  }

  var summary = monthlySummaryRows(data).map(function (row, index, all) {
    var last = index === all.length - 1;
    return '<tr' + (last ? ' class="print-subtotal"' : '') + '><td>' + escapeHtml(row[0]) + '</td><td class="num">' + formatRupiah(row[1]) + '</td></tr>';
  }).join('');

  var sections = data.sections.filter(function (item) {
    return item.rows.length;
  }).map(function (item) {
    var body = item.rows.map(function (row, index) {
      return '<tr>' +
        '<td>' + (index + 1) + '</td>' +
        '<td>' + escapeHtml(row.name) + '</td>' +
        '<td class="num">' + row.qty + '</td>' +
        '<td class="num">' + formatRupiah(row.sales) + '</td>' +
        '<td class="num">' + formatRupiah(row.cost) + '</td>' +
        '<td class="num">' + formatRupiah(row.profit) + '</td>' +
        '</tr>';
    }).join('');
    return '<h2 class="print-section">' + escapeHtml(item.meta.label) + '</h2>' +
      '<table class="print-table"><thead><tr><th>No</th><th>Barang</th><th class="num">Terjual</th><th class="num">Omzet</th><th class="num">' + escapeHtml(item.meta.costLabel) + '</th><th class="num">' + escapeHtml(item.meta.profitLabel) + '</th></tr></thead>' +
      '<tbody>' + body +
      '<tr class="print-subtotal"><td></td><td>Subtotal ' + escapeHtml(item.meta.label) + '</td><td class="num">' + item.sum.qty + '</td><td class="num">' + formatRupiah(item.sum.sales) + '</td><td class="num">' + formatRupiah(item.sum.cost) + '</td><td class="num">' + formatRupiah(item.sum.profit) + '</td></tr>' +
      '</tbody></table>';
  }).join('');

  var note = data.noCost > 0
    ? '<p class="print-hint">Omzet ' + formatRupiah(data.noCost) + ' berasal dari produk yang modalnya belum diisi, sehingga tidak masuk perhitungan laba.</p>'
    : '';

  printDocument(
    '<section class="print-doc">' +
    '<header class="print-head print-brand">' +
    '<img class="print-logo" src="' + REPORT_LOGO_URL + '" alt="">' +
    '<div><h1>Laporan Penjualan Bulanan</h1><p>' + escapeHtml(ORG_NAME) + ' · ' + escapeHtml(APP_NAME) + '</p></div>' +
    '</header>' +
    '<dl class="print-meta">' +
    '<div><dt>Periode</dt><dd>' + escapeHtml(data.label) + '</dd></div>' +
    '<div><dt>Tanggal</dt><dd>' + periodLabel(data.range) + '</dd></div>' +
    '<div><dt>Jumlah shift</dt><dd>' + data.shiftCount + '</dd></div>' +
    '<div><dt>Transaksi</dt><dd>' + data.totals.count + '</dd></div>' +
    '<div><dt>Dicetak</dt><dd>' + formatDateTime(toLocalISO()) + '</dd></div>' +
    '</dl>' +
    '<h2 class="print-section">Ringkasan</h2>' +
    '<table class="print-table print-summary"><tbody>' + summary + '</tbody></table>' +
    sections + note +
    '<div class="print-sign"><div><span>Kasir</span></div><div><span>Pengurus Koperasi</span></div></div>' +
    '</section>'
  );
}

function exportMonthlyReportXLSX() {
  var data = monthlyReportData();
  if (!data.totals.count) {
    showToast('Tidak ada transaksi pada bulan ini.', true);
    return;
  }
  var sheets = [{
    name: 'Ringkasan',
    columns: [{ header: 'Keterangan', width: 34 }, { header: data.label, width: 22, type: 'money' }],
    rows: [['Periode', periodLabel(data.range)], ['Jumlah shift', String(data.shiftCount)], ['Jumlah transaksi', String(data.totals.count)]].concat(monthlySummaryRows(data))
  }];
  data.sections.forEach(function (item) {
    sheets.push({
      name: item.meta.label,
      columns: [
        { header: 'Barang', width: 34 },
        { header: 'Terjual', width: 10, type: 'count', total: true },
        { header: 'Omzet', width: 16, type: 'money', total: true },
        { header: item.meta.costLabel, width: 18, type: 'money', total: true },
        { header: item.meta.profitLabel, width: 18, type: 'money', total: true }
      ],
      rows: item.rows.map(function (row) {
        return [row.name, row.qty, row.sales, row.cost, row.profit];
      })
    });
  });
  exportWorkbook('mahoni-laporan-bulanan-' + data.range.from.slice(0, 7) + '.xlsx', sheets);
}
