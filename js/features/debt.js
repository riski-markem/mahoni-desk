'use strict';

function debtPeriodRange() {
  var periodInput = byId('debtPeriod');
  var period = periodInput ? periodInput.value : 'ALL';
  if (period !== 'WEEK' && period !== 'MONTH') return null;
  var dateInput = byId('debtDate');
  return periodRange(period, dateInput && dateInput.value ? dateInput.value : todayDate());
}

function debtTransactions() {
  var range = debtPeriodRange();
  return getData().transactions.filter(function (trx) {
    if (trx.paymentMethod !== 'HUTANG') return false;
    if (!range) return true;
    var day = trx.timestamp.slice(0, 10);
    return day >= range.from && day <= range.to;
  }).sort(function (a, b) {
    return a.timestamp < b.timestamp ? 1 : -1;
  });
}

function shiftLabelOf(shiftId, index) {
  var shift = index ? index.get(shiftId) : findShift(shiftId);
  return shift ? 'Shift ' + shift.shiftNumber : '-';
}

function debtorLabel(trx) {
  return trx.memberNo ? trx.debtorName + ' · ' + trx.memberNo : trx.debtorName;
}

function debtorSubline(trx) {
  var parts = [trx.memberNo, trx.debtorNote].filter(Boolean);
  return parts.length ? '<br><small>' + escapeHtml(parts.join(' · ')) + '</small>' : '';
}

var DEBT_METHOD_LABELS = { CASH: 'Cash', POTONG_GAJI: 'Potong Gaji' };
var debtPayState = null;
var debtHistState = null;

function debtPaidAmount(trx) {
  if (trx.debtStatus === 'LUNAS') return trx.totalAmount;
  return Math.min(trx.totalAmount, Math.max(0, Number(trx.paidAmount) || 0));
}

function debtRemaining(trx) {
  return trx.totalAmount - debtPaidAmount(trx);
}

function memberOpenDebts(memberId) {
  return getData().transactions.filter(function (trx) {
    return trx.paymentMethod === 'HUTANG' && trx.memberId === memberId && debtRemaining(trx) > 0;
  }).sort(function (a, b) {
    return a.timestamp < b.timestamp ? -1 : 1;
  });
}

function sumRemaining(rows) {
  return rows.reduce(function (sum, trx) { return sum + debtRemaining(trx); }, 0);
}

function allocateDebtPayment(rows, amount, method, shift, note, at) {
  var left = amount;
  var touched = [];
  rows.forEach(function (trx) {
    if (left < 1) return;
    var part = Math.min(left, debtRemaining(trx));
    var entry = { at: at, amount: part, method: method };
    if (shift) entry.shiftId = shift.id;
    if (note) entry.note = note;
    trx.debtPayments = (trx.debtPayments || []).concat(entry);
    trx.paidAmount = debtPaidAmount(trx) + part;
    if (debtRemaining(trx) === 0) {
      trx.debtStatus = 'LUNAS';
      trx.paidAt = at;
    }
    left -= part;
    touched.push(trx);
  });
  return touched;
}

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

function markDebtPaid(id) {
  var trx = findRecord('transactions', id);
  if (!trx || trx.paymentMethod !== 'HUTANG' || debtRemaining(trx) < 1) return;
  openDebtPayment(trx.memberId);
}

function onDebtPayKey(event) {
  if (event.key === 'Escape') closeDebtPayment();
}

function closeDebtPayment() {
  var root = byId('debtPayRoot');
  if (root) root.remove();
  document.removeEventListener('keydown', onDebtPayKey);
  debtPayState = null;
}

function updateDebtPayHint() {
  var node = byId('debtPayHint');
  if (!node || !debtPayState) return;
  if (debtPayState.method === 'CASH') {
    var shift = getActiveShift();
    node.textContent = shift
      ? 'Uang cash dihitung masuk ke kas Shift ' + shift.shiftNumber + '.'
      : 'Belum ada shift berjalan. Buka shift untuk menerima pembayaran cash.';
  } else {
    node.textContent = 'Dicatat sebagai potongan gaji. Tidak menambah uang di laci kasir.';
  }
}

function selectDebtMethod(method) {
  if (!debtPayState || !DEBT_METHOD_LABELS[method]) return;
  debtPayState.method = method;
  document.querySelectorAll('#debtPayRoot .pay-btn').forEach(function (button) {
    button.classList.toggle('is-active', button.getAttribute('data-method') === method);
  });
  updateDebtPayHint();
}

function openDebtPayment(memberId) {
  var member = findMember(memberId);
  var rows = member ? memberOpenDebts(member.id) : [];
  if (!rows.length) {
    showToast('Tidak ada hutang yang belum lunas.', true);
    return;
  }
  closeDebtPayment();
  var owed = sumRemaining(rows);
  debtPayState = { memberId: member.id, method: 'CASH' };
  var root = document.createElement('div');
  root.id = 'debtPayRoot';
  root.className = 'modal-root';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Bayar hutang member');
  root.innerHTML = '<div class="modal">' +
    '<h3>Bayar Hutang</h3>' +
    '<p>' + escapeHtml(member.name) + ' · ' + escapeHtml(member.memberNo) + '\nSisa hutang: ' + formatRupiah(owed) + '</p>' +
    '<div class="payment-methods" style="grid-template-columns: repeat(2, minmax(0, 1fr)); margin-top: 12px" role="group" aria-label="Cara pembayaran">' +
    '<button type="button" class="pay-btn is-active" data-method="CASH" onclick="selectDebtMethod(\'CASH\')">Cash</button>' +
    '<button type="button" class="pay-btn" data-method="POTONG_GAJI" onclick="selectDebtMethod(\'POTONG_GAJI\')">Potong Gaji</button>' +
    '</div>' +
    '<label class="field" style="margin-top: 12px"><span>Nominal dibayar</span>' +
    '<input type="text" id="debtPayAmount" class="input" inputmode="numeric" autocomplete="off" data-money value="' + groupThousands(String(owed)) + '"></label>' +
    '<label class="field" style="margin-top: 12px"><span>Catatan (opsional)</span>' +
    '<input type="text" id="debtPayNote" class="input" maxlength="100" autocomplete="off"></label>' +
    '<p id="debtPayHint"></p>' +
    '<div class="btn-row">' +
    '<button type="button" class="btn btn-ghost" onclick="closeDebtPayment()">Batal</button>' +
    '<button type="button" class="btn btn-primary" onclick="submitDebtPayment()">Simpan Pembayaran</button>' +
    '</div></div>';
  root.addEventListener('click', function (event) {
    if (event.target === root) closeDebtPayment();
  });
  document.body.appendChild(root);
  document.addEventListener('keydown', onDebtPayKey);
  updateDebtPayHint();
  var amountInput = byId('debtPayAmount');
  amountInput.focus();
  amountInput.select();
}

async function submitDebtPayment() {
  if (!debtPayState) return;
  if (!canSave()) return;
  var member = findMember(debtPayState.memberId);
  var rows = member ? memberOpenDebts(member.id) : [];
  if (!rows.length) {
    closeDebtPayment();
    showToast('Tidak ada hutang yang belum lunas.', true);
    return;
  }
  var owed = sumRemaining(rows);
  var amount = parseMoney(byId('debtPayAmount').value);
  if (!isFinite(amount) || amount < 1) {
    showToast('Isi nominal pembayaran.', true);
    byId('debtPayAmount').focus();
    return;
  }
  if (amount > owed) {
    showToast('Nominal melebihi sisa hutang ' + formatRupiah(owed) + '.', true);
    byId('debtPayAmount').focus();
    return;
  }
  var method = debtPayState.method;
  var shift = null;
  if (method === 'CASH') {
    shift = getActiveShift();
    if (!shift) {
      showToast('Buka shift terlebih dahulu untuk menerima pembayaran cash.', true);
      return;
    }
  }
  var note = byId('debtPayNote').value.trim().slice(0, 100);
  var at = toLocalISO();
  var touched = allocateDebtPayment(rows, amount, method, shift, note, at);
  var cleared = amount === owed;
  var name = member.name;
  closeDebtPayment();
  var saved = touched.length === 1 ? await commitRecord('transactions', touched[0]) : await commit();
  if (!saved) return;
  renderActivePage();
  showToast(DEBT_METHOD_LABELS[method] + ' ' + formatRupiah(amount) + ' dari ' + name + ' tercatat.' + (cleared ? ' Hutang lunas.' : ''));
}

function debtPaymentGroups(memberId) {
  var map = new Map();
  getData().transactions.forEach(function (trx) {
    if (trx.paymentMethod !== 'HUTANG' || trx.memberId !== memberId || !trx.debtPayments) return;
    trx.debtPayments.forEach(function (pay) {
      var key = [pay.at, pay.method, pay.shiftId || '', pay.note || '', pay.voidedAt || ''].join('|');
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
  if (!group || !canCancelDebtPayment(group)) {
    showToast('Pembayaran sudah berubah. Buka riwayat lagi.', true);
    return;
  }
  var touched = [];
  var voidedAt = toLocalISO();
  group.parts.forEach(function (part) {
    var trx = part.trx;
    part.pay.voidedAt = voidedAt;
    trx.paidAmount = trx.debtPayments.reduce(function (sum, pay) { return pay.voidedAt ? sum : sum + pay.amount; }, 0);
    trx.debtStatus = 'BELUM_LUNAS';
    delete trx.paidAt;
    touched.push(trx);
  });
  var saved = touched.length === 1 ? await commitRecord('transactions', touched[0]) : await commit();
  if (!saved) return;
  renderActivePage();
  showToast('Pembayaran ' + label + ' ' + formatRupiah(group.amount) + ' dibatalkan.');
}

function bulkSalaryFoundations() {
  var unpaid = unpaidByMember(getData().transactions);
  var names = [];
  getData().members.forEach(function (member) {
    if (unpaid.has(member.id) && names.indexOf(member.foundation) === -1) names.push(member.foundation);
  });
  return names.sort();
}

function bulkSalaryMembers(foundation) {
  var unpaid = unpaidByMember(getData().transactions);
  return getData().members.filter(function (member) {
    return unpaid.has(member.id) && member.foundation === foundation;
  }).sort(function (a, b) {
    return a.name.localeCompare(b.name);
  }).map(function (member) {
    return { member: member, owed: unpaid.get(member.id) };
  });
}

function onBulkSalaryKey(event) {
  if (event.key === 'Escape') closeBulkSalary();
}

function closeBulkSalary() {
  var root = byId('bulkSalaryRoot');
  if (root) root.remove();
  document.removeEventListener('keydown', onBulkSalaryKey);
}

function updateBulkSalaryTotal() {
  var node = byId('bulkSalaryTotal');
  if (!node) return;
  var total = 0;
  var count = 0;
  document.querySelectorAll('#bulkSalaryRows .bulk-check').forEach(function (check) {
    if (!check.checked) return;
    var amount = parseMoney(check.parentNode.parentNode.querySelector('.bulk-amount').value);
    if (!isFinite(amount) || amount < 1) return;
    total += amount;
    count += 1;
  });
  node.textContent = 'Total potongan: ' + formatRupiah(total) + ' (' + count + ' member)';
}

function renderBulkSalaryRows() {
  var foundation = byId('bulkSalaryFoundation').value;
  var list = bulkSalaryMembers(foundation);
  byId('bulkSalaryRows').innerHTML = list.map(function (entry) {
    var id = safeId(entry.member.id);
    return '<div class="summary-box" style="margin-top: 10px">' +
      '<label style="display: flex; gap: 8px; align-items: center">' +
      '<input type="checkbox" class="bulk-check" data-member="' + id + '" checked onchange="updateBulkSalaryTotal()">' +
      '<span><strong>' + escapeHtml(entry.member.name) + '</strong> · ' + escapeHtml(entry.member.memberNo) + '<br><small>Sisa hutang ' + formatRupiah(entry.owed) + '</small></span>' +
      '</label>' +
      '<input type="text" class="input bulk-amount" style="margin-top: 8px" inputmode="numeric" autocomplete="off" data-money data-member="' + id + '" value="' + groupThousands(String(entry.owed)) + '" oninput="updateBulkSalaryTotal()">' +
      '</div>';
  }).join('');
  updateBulkSalaryTotal();
}

function openBulkSalaryDeduction() {
  var foundations = bulkSalaryFoundations();
  if (!foundations.length) {
    showToast('Tidak ada hutang yang belum lunas.', true);
    return;
  }
  closeBulkSalary();
  var root = document.createElement('div');
  root.id = 'bulkSalaryRoot';
  root.className = 'modal-root';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Potong gaji massal');
  root.innerHTML = '<div class="modal">' +
    '<h3>Potong Gaji Massal</h3>' +
    '<p>Catat potongan gaji beberapa member sekaligus. Tidak menambah uang di laci kasir.</p>' +
    '<label class="field" style="margin-top: 12px"><span>Yayasan</span>' +
    '<select id="bulkSalaryFoundation" class="input" onchange="renderBulkSalaryRows()">' +
    foundations.map(function (name) { return '<option value="' + escapeHtml(name) + '">' + escapeHtml(name) + '</option>'; }).join('') +
    '</select></label>' +
    '<div id="bulkSalaryRows"></div>' +
    '<label class="field" style="margin-top: 12px"><span>Catatan (opsional)</span>' +
    '<input type="text" id="bulkSalaryNote" class="input" maxlength="100" autocomplete="off" placeholder="Contoh: Gajian Desember"></label>' +
    '<p id="bulkSalaryTotal"></p>' +
    '<div class="btn-row">' +
    '<button type="button" class="btn btn-ghost" onclick="closeBulkSalary()">Batal</button>' +
    '<button type="button" class="btn btn-primary" onclick="submitBulkSalary()">Simpan Potongan</button>' +
    '</div></div>';
  root.addEventListener('click', function (event) {
    if (event.target === root) closeBulkSalary();
  });
  document.body.appendChild(root);
  document.addEventListener('keydown', onBulkSalaryKey);
  renderBulkSalaryRows();
}

async function submitBulkSalary() {
  if (!byId('bulkSalaryRoot')) return;
  if (!canSave()) return;
  var entries = [];
  var invalid = '';
  document.querySelectorAll('#bulkSalaryRows .bulk-check').forEach(function (check) {
    if (!check.checked || invalid) return;
    var id = check.getAttribute('data-member');
    var member = findMember(id);
    var rows = member ? memberOpenDebts(id) : [];
    if (!rows.length) return;
    var owed = sumRemaining(rows);
    var amount = parseMoney(check.parentNode.parentNode.querySelector('.bulk-amount').value);
    if (!isFinite(amount) || amount < 1) invalid = 'Nominal ' + member.name + ' belum diisi.';
    else if (amount > owed) invalid = 'Nominal ' + member.name + ' melebihi sisa hutang ' + formatRupiah(owed) + '.';
    else entries.push({ rows: rows, amount: amount });
  });
  if (invalid) {
    showToast(invalid, true);
    return;
  }
  if (!entries.length) {
    showToast('Pilih minimal satu member.', true);
    return;
  }
  var note = byId('bulkSalaryNote').value.trim().slice(0, 100);
  var at = toLocalISO();
  var touched = [];
  var total = 0;
  entries.forEach(function (entry) {
    touched = touched.concat(allocateDebtPayment(entry.rows, entry.amount, 'POTONG_GAJI', null, note, at));
    total += entry.amount;
  });
  var count = entries.length;
  closeBulkSalary();
  var saved = touched.length === 1 ? await commitRecord('transactions', touched[0]) : await commit();
  if (!saved) return;
  renderActivePage();
  showToast('Potong gaji ' + formatRupiah(total) + ' dicatat untuk ' + count + ' member.');
}

function memberUnpaidTotal(memberId) {
  var total = 0;
  getData().transactions.forEach(function (trx) {
    if (trx.paymentMethod === 'HUTANG' && trx.memberId === memberId) total += debtRemaining(trx);
  });
  return total;
}

function unpaidByMember(transactions) {
  var sums = new Map();
  transactions.forEach(function (trx) {
    if (trx.paymentMethod !== 'HUTANG') return;
    var remaining = debtRemaining(trx);
    if (remaining < 1) return;
    var previous = sums.has(trx.memberId) ? sums.get(trx.memberId) : 0;
    sums.set(trx.memberId, previous + remaining);
  });
  return sums;
}

function memberRemainingLimit(member, unpaid) {
  if (!member || !member.limit) return null;
  if (unpaid === undefined) unpaid = memberUnpaidTotal(member.id);
  return Math.max(0, member.limit - unpaid);
}