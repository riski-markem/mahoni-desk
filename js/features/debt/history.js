'use strict';

function debtPaymentGroups(memberId) {
  var map = new Map();
  getData().transactions.forEach(function (trx) {
    if (trx.paymentMethod !== 'HUTANG' || trx.memberId !== memberId || !trx.debtPayments) return;
    trx.debtPayments.forEach(function (pay) {
      var key = debtPaymentKey(pay);
      var group = map.get(key);
      if (!group) {
        group = { key: key, at: pay.at, method: pay.method, shiftId: pay.shiftId || '', note: pay.note || '', voidedAt: pay.voidedAt || '', amount: 0, parts: [] };
        map.set(key, group);
      }
      group.amount += pay.amount;
      group.parts.push({ trx: trx, pay: pay });
    });
  });
  return Array.from(map.values()).sort(function (a, b) {
    return a.at < b.at ? 1 : a.at > b.at ? -1 : 0;
  });
}

function canCancelDebtPayment(group) {
  if (group.voidedAt) return false;
  if (group.method !== 'CASH') return true;
  var shift = findShift(group.shiftId);
  return !!shift && shift.status === 'OPEN';
}

function onDebtHistKey(event) {
  if (event.key === 'Escape') closeDebtHistory();
}

function closeDebtHistory() {
  var root = byId('debtHistRoot');
  if (root) root.remove();
  document.removeEventListener('keydown', onDebtHistKey);
  debtHistState = null;
}

function openDebtHistory(memberId) {
  var member = findMember(memberId);
  var groups = member ? debtPaymentGroups(member.id) : [];
  if (!groups.length) {
    showToast('Belum ada pembayaran hutang untuk member ini.', true);
    return;
  }
  closeDebtHistory();
  debtHistState = { memberId: member.id, keys: groups.map(function (group) { return group.key; }) };
  var items = groups.map(function (group, index) {
    var action = group.voidedAt
      ? summaryLine('Status', 'Dibatalkan ' + formatDateTime(group.voidedAt))
      : canCancelDebtPayment(group)
        ? '<button type="button" class="btn btn-small btn-danger" style="margin-top: 8px" onclick="cancelDebtPayment(' + index + ')">Batalkan</button>'
        : '<p>Cash dari shift yang sudah ditutup tidak bisa dibatalkan.</p>';
    return '<div class="summary-box" style="margin-top: 10px' + (group.voidedAt ? '; opacity: 0.6' : '') + '">' +
      summaryLine(DEBT_METHOD_LABELS[group.method] || group.method, formatRupiah(group.amount), true) +
      summaryLine('Waktu', formatDateTime(group.at)) +
      (group.note ? summaryLine('Catatan', group.note) : '') +
      action + '</div>';
  }).join('');
  var root = document.createElement('div');
  root.id = 'debtHistRoot';
  root.className = 'modal-root';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Riwayat pembayaran hutang');
  root.innerHTML = '<div class="modal">' +
    '<h3>Riwayat Pembayaran</h3>' +
    '<p>' + escapeHtml(member.name) + ' · ' + escapeHtml(member.memberNo) + '</p>' +
    items +
    '<div class="btn-row"><button type="button" class="btn btn-ghost" onclick="closeDebtHistory()">Tutup</button></div>' +
    '</div>';
  root.addEventListener('click', function (event) {
    if (event.target === root) closeDebtHistory();
  });
  document.body.appendChild(root);
  document.addEventListener('keydown', onDebtHistKey);
}

async function cancelDebtPayment(index) {
  if (!debtHistState) return;
  var memberId = debtHistState.memberId;
  var key = debtHistState.keys[index];
  var findGroup = function () {
    return debtPaymentGroups(memberId).find(function (group) { return group.key === key; });
  };
  var group = findGroup();
  closeDebtHistory();
  if (!group || group.voidedAt) {
    showToast(group ? 'Pembayaran ini sudah dibatalkan.' : 'Pembayaran tidak ditemukan.', true);
    return;
  }
  if (!canCancelDebtPayment(group)) {
    showToast('Cash dari shift yang sudah ditutup tidak bisa dibatalkan.', true);
    openDebtHistory(memberId);
    return;
  }
  const confirmedAmount = group.amount;
  const confirmedParts = JSON.stringify(group.parts.map(part => [part.trx.id, part.pay.amount]));
  var label = DEBT_METHOD_LABELS[group.method] || group.method;
  var accepted = await openModal({
    title: 'Batalkan Pembayaran?',
    message: label + ' ' + formatRupiah(group.amount) + ' pada ' + formatDateTime(group.at) + ' akan dibatalkan.\nHutang member kembali bertambah' +
      (group.method === 'CASH' ? ' dan uang ini tidak lagi dihitung di kas shift.' : '.') + '\nPembayaran tetap tercatat di riwayat sebagai dibatalkan.',
    confirmLabel: 'Batalkan Pembayaran',
    cancelLabel: 'Kembali',
    danger: true
  });
  if (!accepted) {
    openDebtHistory(memberId);
    return;
  }
  if (!canSave()) return;
  group = findGroup();
  if (!group || !canCancelDebtPayment(group) || group.amount !== confirmedAmount ||
      JSON.stringify(group.parts.map(part => [part.trx.id, part.pay.amount])) !== confirmedParts) {
    showToast('Pembayaran sudah berubah. Buka riwayat lagi.', true);
    return;
  }
  var touched = [];
  var voidedAt = debtPaymentTime();
  group.parts.forEach(function (part) {
    var trx = part.trx;
    trx.paidAmount = Math.max(0, debtPaidAmount(trx) - part.pay.amount);
    part.pay.voidedAt = voidedAt;
    trx.debtStatus = 'BELUM_LUNAS';
    delete trx.paidAt;
    touched.push(trx);
  });
  var saved = group.method !== 'CASH' && touched.length === 1 ? await commitRecord('transactions', touched[0]) : await commit();
  if (!saved) return;
  renderActivePage();
  showToast('Pembayaran ' + label + ' ' + formatRupiah(group.amount) + ' dibatalkan.');
}
