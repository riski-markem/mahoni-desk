'use strict';

var paymentQuote = null;

function quoteFor(lines, shift) {
  return JSON.stringify([shift.id, lines.map(function (row) {
    return [row.type, row.refId, row.name, row.qty, row.price, row.cost, row.sub];
  })]);
}

function openPayment() {
  if (!canSave()) return;
  if (pendingSaleId) return verifyPreviousSale();
  if (!getActiveShift()) {
    showToast('Buka shift terlebih dahulu.', true);
    return;
  }
  const lines = syncCart();
  if (!lines.length) {
    showToast('Keranjang masih kosong.', true);
    return;
  }
  resetPaymentFields();
  paymentQuote = quoteFor(lines, getActiveShift());
  selectPayment('CASH', cartTotal(lines));
  renderCart(lines);
  byId('paySheet').hidden = false;
  document.body.classList.add('sheet-open');
}

function closePaymentSheet() {
  paymentQuote = null;
  revokePin();
  byId('debtPin').value = '';
  byId('paySheet').hidden = true;
  document.body.classList.remove('sheet-open');
}

function renderQuickCash(total) {
  var options = [];
  if (total > 0) {
    options.push(total);
    QUICK_CASH_STEPS.forEach(function (step) {
      var rounded = Math.ceil(total / step) * step;
      if (options.indexOf(rounded) === -1) options.push(rounded);
    });
  }
  byId('quickCash').innerHTML = options.slice(0, 4).map(function (amount, index) {
    return '<button type="button" class="chip" onclick="setQuickCash(' + amount + ')">' +
      (index === 0 ? 'Uang pas' : formatRupiah(amount)) + '</button>';
  }).join('');
}

function setQuickCash(amount) {
  setMoney('cashReceived', amount);
  calcChange();
}

function selectPayment(method, total) {
  uiState.payment = method;
  document.querySelectorAll('.pay-btn').forEach(function (btn) {
    btn.classList.toggle('is-active', btn.getAttribute('data-method') === method);
  });
  byId('cashFields').hidden = method !== 'CASH';
  byId('qrFields').hidden = method !== 'QR';
  byId('debtFields').hidden = method !== 'HUTANG';
  byId('changeRow').hidden = method !== 'CASH';
  calcChange(total);
}

function calcChange(total) {
  if (total === undefined) total = cartTotal(syncCart());
  var received = toAmount(byId('cashReceived').value);
  var row = byId('cashChange').parentElement;
  var label = row.firstElementChild;
  var short = received > 0 && received < total;
  row.classList.toggle('is-short', short);
  label.textContent = short ? 'Kurang' : 'Kembalian';
  byId('cashChange').textContent = formatRupiah(short ? total - received : Math.max(0, received - total));
}

function resetPaymentFields() {
  byId('cashReceived').value = '';
  byId('qrNote').value = '';
  byId('debtorNote').value = '';
  byId('memberSearch').value = '';
  byId('memberResults').innerHTML = '';
  byId('debtPin').value = '';
  uiState.debtMember = null;
  revokePin();
  uiState.pinFails = 0;
  renderDebtMember();
}
