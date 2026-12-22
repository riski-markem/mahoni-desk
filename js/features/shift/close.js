'use strict';

function updateCloseDiff(totals) {
  var shift = getActiveShift();
  var node = byId('cashDiff');
  var raw = byId('physicalCash').value;
  node.classList.remove('is-positive', 'is-negative');
  if (!shift || raw === '') {
    node.textContent = formatRupiah(0);
    return;
  }
  var diff = toAmount(raw) - expectedCash(shift, totals || shiftTotals(shift.id));
  node.textContent = signedRupiah(diff);
  if (diff > 0) node.classList.add('is-positive');
  if (diff < 0) node.classList.add('is-negative');
}

function closeShift() {
  var shift = getActiveShift();
  if (!shift) return;
  var raw = byId('physicalCash').value;
  if (raw === '') {
    showToast('Isi uang tunai fisik di laci terlebih dahulu.', true);
    byId('physicalCash').focus();
    return;
  }
  var physical = toAmount(raw);
  var totals = shiftTotals(shift.id);
  var expected = expectedCash(shift, totals);
  var diff = physical - expected;
  var note = byId('handoverNote').value.trim().slice(0, 300);

  confirmAction(
    'Tutup Shift ' + shift.shiftNumber,
    'Uang seharusnya: ' + formatRupiah(expected) + '\nUang fisik: ' + formatRupiah(physical) + '\nSelisih: ' + signedRupiah(diff) +
      '\nModal awal shift berikutnya: ' + formatRupiah(physical) +
      '\n\nShift tidak bisa dibuka lagi setelah ditutup.',
    'Tutup Shift',
    true
  ).then(async function (ok) {
    if (!canSave()) return;
    if (!ok) return;
    var current = getActiveShift();
    const latest = current && shiftTotals(current.id);
    if (!current || current.id !== shift.id || expectedCash(current, latest) !== expected ||
        JSON.stringify(latest) !== JSON.stringify(totals)) {
      return showToast('Shift berubah. Periksa ulang kas sebelum menutup.', true);
    }
    current.status = 'CLOSED';
    current.closedAt = toLocalISO();
    current.physicalCash = physical;
    current.expectedCash = expected;
    current.cashDiff = diff;
    current.totals = latest;
    if (note) current.handoverNote = note;
    if (!await commit()) return;
    byId('physicalCash').value = '';
    byId('handoverNote').value = '';
    renderActivePage();
    openModal({
      title: 'Shift ditutup',
      message: 'Total omzet: ' + formatRupiah(current.totals.total) + '\nSelisih kas: ' + signedRupiah(diff) + '\nSerahkan uang ' + formatRupiah(physical) + ' ke kasir berikutnya.',
      confirmLabel: 'Selesai',
      showCancel: false
    });
  });
}
