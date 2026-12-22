'use strict';

function toggleDepositorArchive() {
  showDepositorArchive = !showDepositorArchive;
  renderConsignments();
}

function depositorToken(name) {
  return encodeURIComponent(name).replace(/'/g, '%27');
}

function payDepositorBy(token) {
  var name = decodeURIComponent(token);
  var items = getData().consignmentItems.filter(function (item) {
    return item.depositorName === name && consignUnpaidQty(item) > 0;
  });
  if (!items.length) {
    showToast('Tidak ada hak penitip yang belum dibayar.', true);
    return;
  }
  settleConsignments(name, items);
}

function payConsignment(id) {
  var item = findConsignment(id);
  if (!item || consignUnpaidQty(item) < 1) return;
  settleConsignments(item.depositorName, [item]);
}

function settleConsignments(name, items) {
  var ids = items.map(function (item) { return item.id; });
  var snapshot = JSON.stringify(items);
  const sales = consignSalesIndex();
  const amounts = items.map(item => consignOwed(item, sales));
  const total = amounts.reduce((sum, amount) => sum + amount, 0);
  if (!Number.isSafeInteger(total) || amounts.some(amount => !Number.isSafeInteger(amount) || amount <= 0)) {
    return showToast('Periksa selisih riwayat penjualan dan pembayaran titipan.', true);
  }
  confirmAction('Bayar penitip', name + '\n' + items.length + ' barang terjual belum dibayar.\nTotal dibayar: ' + formatRupiah(total), 'Bayar').then(async function (ok) {
    if (!canSave()) return;
    if (!ok) return;
    var current = ids.map(findConsignment).filter(Boolean);
    const latest = consignSalesIndex();
    if (current.length !== ids.length || JSON.stringify(current) !== snapshot ||
        current.some((item, i) => consignOwed(item, latest) !== amounts[i])) {
      showToast('Data berubah. Periksa kembali.', true);
      return;
    }
    var at = toLocalISO();
    current.forEach(function (item, index) {
      var qty = consignUnpaidQty(item);
      item.payments = (item.payments || []).concat({ at: at, qty: qty, amount: amounts[index] });
      item.paidQty = item.soldQty;
    });
    var saved = current.length === 1 ? await commitRecord('consignmentItems', current[0]) : await commit();
    if (!saved) return;
    renderActivePage();
    showToast('Pembayaran ' + formatRupiah(total) + ' untuk ' + name + ' tercatat.');
  });
}

function findConsignment(id) {
  return findRecord('consignmentItems', id);
}

function takeRemaining(id) {
  var item = findConsignment(id);
  if (!item) return;
  var original = JSON.stringify(item);
  var remaining = consignRemaining(item);
  if (remaining < 1) return;
  openModal({
    title: 'Ambil sisa titipan',
    message: item.depositorName + ' - ' + item.itemName + '\nSisa tersedia: ' + remaining +
      '. Berapa unit yang diambil kembali? Sisanya tetap dijual di sesi berikutnya.',
    confirmLabel: 'Simpan',
    input: { min: 0, max: remaining, value: remaining }
  }).then(async function (taken) {
    if (!canSave()) return;
    if (taken === null) return;
    if (original !== JSON.stringify(findConsignment(id))) return showToast('Data berubah. Periksa kembali.', true);
    var current = findConsignment(id);
    if (!current) return;
    var left = consignRemaining(current);
    var qty = Math.min(taken, left);
    current.returnedQty += qty;
    var rest = left - qty;
    if (rest === 0) {
      current.status = 'RETURNED';
      current.carriedOverQty = 0;
    } else {
      current.status = 'CARRIED_OVER';
      current.carriedOverQty = rest;
    }
    if (!await commitRecord('consignmentItems', current)) return;
    renderActivePage();
    showToast(rest === 0 ? 'Sisa titipan diambil penitip.' : qty + ' unit diambil, ' + rest + ' unit ditinggal.');
  });
}

function carryOver(id) {
  var item = findConsignment(id);
  if (!item) return;
  var original = JSON.stringify(item);
  var remaining = consignRemaining(item);
  if (remaining < 1) return;
  confirmAction('Tinggalkan sisa titipan', item.depositorName + ' - ' + item.itemName + '\n' + remaining + ' unit tetap dijual di sesi berikutnya.', 'Tinggalkan').then(async function (ok) {
    if (!canSave()) return;
    if (!ok) return;
    if (original !== JSON.stringify(findConsignment(id))) return showToast('Data berubah. Periksa kembali.', true);
    var current = findConsignment(id);
    if (!current) return;
    current.status = 'CARRIED_OVER';
    current.carriedOverQty = consignRemaining(current);
    if (!await commitRecord('consignmentItems', current)) return;
    renderActivePage();
    showToast('Sisa titipan ditinggal untuk sesi berikutnya.');
  });
}
