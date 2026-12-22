'use strict';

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
  const activeShift = getActiveShift();
  debtPayState = {
    memberId: member.id, method: 'CASH', snapshot: debtSnapshot(member, rows),
    shiftId: activeShift && activeShift.id
  };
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
  if (debtPayState.snapshot !== debtSnapshot(member, rows)) {
    closeDebtPayment();
    return showToast('Data hutang berubah. Buka ulang pembayaran untuk memeriksa sisanya.', true);
  }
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
    if (shift && shift.id !== debtPayState.shiftId) {
      closeDebtPayment();
      return showToast('Shift berubah. Periksa kembali penerima uang tunai.', true);
    }
    if (!shift) {
      showToast('Buka shift terlebih dahulu untuk menerima pembayaran cash.', true);
      return;
    }
  }
  var note = byId('debtPayNote').value.trim().slice(0, 100);
  var at = debtPaymentTime();
  var touched = allocateDebtPayment(rows, amount, method, shift, note, at);
  var cleared = amount === owed;
  var name = member.name;
  closeDebtPayment();
  var saved = method !== 'CASH' && touched.length === 1 ? await commitRecord('transactions', touched[0]) : await commit();
  if (!saved) return;
  renderActivePage();
  showToast(DEBT_METHOD_LABELS[method] + ' ' + formatRupiah(amount) + ' dari ' + name + ' tercatat.' + (cleared ? ' Hutang lunas.' : ''));
}
