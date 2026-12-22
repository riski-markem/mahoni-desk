'use strict';

var REPORT_LOGO_URL = 'icons/logo-koperasi.jpg';
var MONTHLY_SECTIONS = [
  { key: 'MINUMAN', label: 'Minuman', costLabel: 'Modal', profitLabel: 'Laba' },
  { key: 'MAKANAN', label: 'Makanan', costLabel: 'Modal', profitLabel: 'Laba' },
  { key: 'ROKOK', label: 'Rokok', costLabel: 'Modal', profitLabel: 'Laba' },
  { key: 'TITIPAN', label: 'Titipan', costLabel: 'Setor Penitip', profitLabel: 'Untung Koperasi' }
];

function monthlyReportLabel(range) {
  var parts = range.from.split('-');
  return new Date(Number(parts[0]), Number(parts[1]) - 1, 1).toLocaleString('id-ID', { month: 'long', year: 'numeric' });
}

function monthlyReportData() {
  var dateInput = byId('reportDate');
  var range = periodRange('MONTH', dateInput ? dateInput.value : '');
  var shifts = getData().shifts.filter(function (shift) {
    var day = shift.openedAt.slice(0, 10);
    return day >= range.from && day <= range.to;
  });
  var selected = indexShifts(shifts);
  const products = new Map(getData().cooperativeProducts.map(product => [product.id, product]));
  var totals = emptyShiftTotals();
  var grouped = totalsForShifts(shifts.map(function (shift) { return shift.id; }));
  grouped.forEach(function (t) {
    Object.keys(totals).forEach(function (key) { totals[key] += t[key]; });
  });

  var sections = {};
  MONTHLY_SECTIONS.forEach(function (section) {
    sections[section.key] = { meta: section, map: new Map(), noCost: 0 };
  });

  getData().transactions.forEach(function (trx) {
    if (!selected.has(trx.shiftId)) return;
    trx.items.forEach(function (line) {
      var key = 'TITIPAN';
      if (line.type === 'COOP') {
        var product = products.get(line.refId);
        key = product ? productCategory(product) : guessCategory(line.name);
      }
      var bucket = sections[key] || sections.MAKANAN;
      var id = line.type + ':' + line.refId;
      var row = bucket.map.get(id);
      if (!row) {
        row = { name: line.name, qty: 0, sales: 0, cost: 0, profit: 0 };
        bucket.map.set(id, row);
      }
      var value = line.price * line.qty;
      row.qty += line.qty;
      row.sales += value;
      if (typeof line.cost === 'number') {
        row.cost += line.cost * line.qty;
        row.profit += (line.price - line.cost) * line.qty;
      } else {
        bucket.noCost += value;
      }
    });
  });

  var list = MONTHLY_SECTIONS.map(function (section) {
    var bucket = sections[section.key];
    var rows = Array.from(bucket.map.values()).sort(function (a, b) {
      return b.sales - a.sales;
    });
    var sum = { qty: 0, sales: 0, cost: 0, profit: 0 };
    rows.forEach(function (row) {
      Object.keys(sum).forEach(function (field) { sum[field] += row[field]; });
    });
    return { meta: section, rows: rows, sum: sum, noCost: bucket.noCost };
  });

  return {
    range: range,
    label: monthlyReportLabel(range),
    shiftCount: shifts.length,
    debtSalary: debtSalaryPaidIn(range),
    totals: totals,
    sections: list,
    noCost: list.reduce(function (acc, item) { return acc + (item.meta.key === 'TITIPAN' ? 0 : item.noCost); }, 0)
  };
}

function debtSalaryPaidIn(range) {
  var total = 0;
  getData().transactions.forEach(function (trx) {
    if (trx.paymentMethod !== 'HUTANG' || !trx.debtPayments) return;
    trx.debtPayments.forEach(function (pay) {
      var day = pay.at.slice(0, 10);
      if (pay.method === 'POTONG_GAJI' && !pay.voidedAt && day >= range.from && day <= range.to) total += pay.amount;
    });
  });
  return total;
}

function monthlySummaryRows(data) {
  var t = data.totals;
  var debtRows = [];
  if (t.debtCash > 0) debtRows.push(['Pembayaran hutang (cash)', t.debtCash]);
  if (data.debtSalary > 0) debtRows.push(['Pembayaran hutang (potong gaji)', data.debtSalary]);
  return [
    ['Total penjualan', t.total],
    ['Penjualan cash', t.cash],
    ['Penjualan transfer / QR', t.qr],
    ['Penjualan hutang gajian', t.hutang]
  ].concat(debtRows, [
    ['Omzet produk koperasi', t.coop],
    ['Modal terjual', t.coopCost],
    ['Laba produk koperasi', t.coopProfit],
    ['Omzet titipan', t.consignment],
    ['Hak penitip', t.consignPayable],
    ['Untung titipan', t.consignProfit],
    ['Total pendapatan koperasi', t.coopProfit + t.consignProfit]
  ]);
}
