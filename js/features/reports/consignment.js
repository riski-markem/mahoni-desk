'use strict';

function exportConsignmentCSV() {
  const sales = consignSalesIndex();
  var rows = getData().consignmentItems.map(function (item) {
    const balance = consignBalance(item, sales);
    var known = typeof item.costPrice === 'number';
    return [
      item.depositorName,
      item.itemName,
      item.price,
      known ? item.costPrice : '',
      known ? item.price - item.costPrice : '',
      item.initialQty,
      item.soldQty,
      balance.revenue,
      known ? balance.cost : '',
      known ? balance.paid : '',
      known ? balance.owed : '',
      known ? balance.profit : '',
      item.returnedQty,
      item.status === 'CARRIED_OVER' ? consignRemaining(item) : 0,
      consignRemaining(item),
      CONSIGN_STATUS_LABELS[item.status] || item.status,
      !known || item.soldQty === 0 ? '' : consignUnpaidQty(item) > 0 ? 'Belum dibayar' : 'Lunas'
    ];
  });
  if (!rows.length) {
    showToast('Belum ada data titipan.', true);
    return;
  }
  exportXLSX('mahoni-titipan-' + todayDate() + '.xlsx', 'Titipan', [
    { header: 'Penitip', width: 18 },
    { header: 'Barang', width: 28 },
    { header: 'Harga Jual', width: 14, type: 'money' },
    { header: 'Harga Setor', width: 14, type: 'money' },
    { header: 'Untung/Unit', width: 14, type: 'money' },
    { header: 'Jumlah Awal', width: 12, type: 'count', total: true },
    { header: 'Terjual', width: 10, type: 'count', total: true },
    { header: 'Nilai Terjual', width: 16, type: 'money', total: true },
    { header: 'Hak Penitip', width: 16, type: 'money', total: true },
    { header: 'Sudah Dibayar', width: 16, type: 'money', total: true },
    { header: 'Belum Dibayar', width: 16, type: 'money', total: true },
    { header: 'Untung Koperasi', width: 17, type: 'money', total: true },
    { header: 'Diambil', width: 10, type: 'count', total: true },
    { header: 'Ditinggal', width: 11, type: 'count', total: true },
    { header: 'Sisa', width: 8, type: 'count', total: true },
    { header: 'Status', width: 13 },
    { header: 'Status Bayar', width: 15 }
  ], rows);
}
