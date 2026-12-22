'use strict';

function bulkSalaryFoundations() {
  var unpaid = unpaidByMember(getData().transactions);
  const names = new Set();
  getData().members.forEach(function (member) {
    if (unpaid.has(member.id)) names.add(member.foundation);
  });
  return Array.from(names).sort();
}

function bulkSalaryMembers(foundation, groups = groupOpenDebts(getData().transactions)) {
  return getData().members.filter(function (member) {
    return groups.has(member.id) && member.foundation === foundation;
  }).sort(function (a, b) {
    return a.name.localeCompare(b.name);
  }).map(function (member) {
    return { member: member, owed: sumRemaining(groups.get(member.id)) };
  });
}

const salarySnapshots = new Map();

function onBulkSalaryKey(event) {
  if (event.key === 'Escape') closeBulkSalary();
}

function closeBulkSalary() {
  salarySnapshots.clear();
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
  const groups = groupOpenDebts(getData().transactions);
  const list = bulkSalaryMembers(foundation, groups);
  salarySnapshots.clear();
  for (const { member } of list) salarySnapshots.set(member.id, debtSnapshot(member, groups.get(member.id)));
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
  const groups = groupOpenDebts(getData().transactions);
  const members = new Map(getData().members.map(member => [member.id, member]));
  const selected = new Set();
  var entries = [];
  var invalid = '';
  document.querySelectorAll('#bulkSalaryRows .bulk-check').forEach(function (check) {
    if (!check.checked || invalid) return;
    var id = check.getAttribute('data-member');
    const member = members.get(id);
    const rows = groups.get(id);
    if (!member || !rows || selected.has(id) || salarySnapshots.get(id) !== debtSnapshot(member, rows)) {
      invalid = 'Data potongan berubah. Buka ulang daftar sebelum menyimpan.';
      return;
    }
    selected.add(id);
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
  var at = debtPaymentTime();
  var total = 0;
  entries.forEach(function (entry) {
    allocateDebtPayment(entry.rows, entry.amount, 'POTONG_GAJI', null, note, at);
    total += entry.amount;
  });
  var count = entries.length;
  closeBulkSalary();
  var saved = await commit();
  if (!saved) return;
  renderActivePage();
  showToast('Potong gaji ' + formatRupiah(total) + ' dicatat untuk ' + count + ' member.');
}
