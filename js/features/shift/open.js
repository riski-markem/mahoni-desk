'use strict';

function updateClock() {
  byId('clockText').textContent = new Date().toLocaleString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function renderShiftState() {
  var shift = getActiveShift();
  var badge = byId('shiftBadge');
  if (shift) {
    badge.textContent = 'Shift ' + shift.shiftNumber + ' • ' + shift.cashierName;
    badge.className = 'shift-badge shift-open';
  } else {
    badge.textContent = 'Shift belum dibuka';
    badge.className = 'shift-badge shift-closed';
  }
  byId('noShiftNotice').hidden = !!shift;
}

async function openShift(event) {
  event.preventDefault();
  if (!canSave()) return;
  if (getActiveShift()) {
    showToast('Masih ada shift yang aktif.', true);
    return;
  }
  var cashier = byId('openCashier').value.trim();
  if (!cashier) {
    showToast('Nama kasir wajib diisi.', true);
    return;
  }
  var number = parseInt(byId('openShiftNumber').value, 10);
  var opening = toAmount(byId('openingCash').value);
  var previous = lastClosedShift();
  var handedOver = previous && typeof previous.physicalCash === 'number';
  if (handedOver && opening !== previous.physicalCash) {
    var gap = opening - previous.physicalCash;
    const previousState = JSON.stringify(previous);
    var proceed = await confirmAction(
      'Modal awal berbeda',
      'Uang fisik shift sebelumnya: ' + formatRupiah(previous.physicalCash) +
        '\nModal awal yang diisi: ' + formatRupiah(opening) +
        '\nSelisih: ' + signedRupiah(gap) +
        '\n\nPastikan uang di laci sudah dihitung bersama kasir sebelumnya.',
      'Tetap Buka Shift',
      true
    );
    if (!proceed) return;
    if (!canSave()) return;
    if (getActiveShift() || JSON.stringify(lastClosedShift()) !== previousState) {
      return showToast('Data shift berubah. Periksa kembali serah terima kas.', true);
    }
  }
  var data = getData();
  var baseId = generateShiftId(number);
  var id = baseId;
  var suffix = 2;
  while (data.shifts.some(function (s) { return s.id === id; })) {
    id = baseId + '-' + suffix;
    suffix += 1;
  }
  var created = {
    id: id,
    shiftNumber: number,
    cashierName: cashier,
    openedAt: toLocalISO(),
    openingCash: opening,
    closedAt: null,
    physicalCash: null,
    status: 'OPEN'
  };
  if (handedOver) {
    created.previousShiftId = previous.id;
    created.handoverGap = opening - previous.physicalCash;
  }
  data.shifts.push(created);
  if (!await commit()) return;
  byId('openingCash').value = '';
  delete byId('openShiftPanel').dataset.dirty;
  renderActivePage();
  showToast('Shift ' + number + ' dibuka oleh ' + cashier + '.');
}
