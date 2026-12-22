'use strict';

async function checkout() {
  if (pendingSaleId || !canSave() || !paymentQuote || byId('paySheet').hidden) return;
  var shift = getActiveShift();
  if (!shift) {
    showToast('Buka shift terlebih dahulu.', true);
    return;
  }
  var lines = syncCart();
  if (!lines.length) {
    closePaymentSheet();
    renderCart(lines);
    showToast('Keranjang masih kosong. Periksa stok terbaru.', true);
    return;
  }

  if (paymentQuote !== quoteFor(lines, shift)) {
    closePaymentSheet();
    renderActivePage();
    showToast('Harga, jumlah, atau shift berubah. Tinjau keranjang kembali.', true);
    return;
  }
  var total = cartTotal(lines);
  if (!Number.isSafeInteger(total) || total < 0) {
    showToast('Total transaksi tidak valid. Periksa harga dan jumlah barang.', true);
    return;
  }
  var method = uiState.payment;
  if (!['CASH', 'QR', 'HUTANG'].includes(method)) {
    showToast('Pilih metode pembayaran yang tersedia.', true);
    return;
  }
  var trx = {
    id: generateId('TRX'),
    shiftId: shift.id,
    timestamp: toLocalISO(),
    paymentMethod: method,
    totalAmount: total,
    items: lines.map(function (line) {
      var entry = { type: line.type, refId: line.refId, name: line.name, price: line.price, qty: line.qty };
      if (typeof line.cost === 'number') entry.cost = line.cost;
      return entry;
    })
  };

  if (method === 'CASH') {
    var received = toAmount(byId('cashReceived').value);
    if (received < total) {
      showToast('Uang diterima kurang dari total tagihan.', true);
      byId('cashReceived').focus();
      return;
    }
    trx.cashReceived = received;
    trx.changeAmount = received - total;
  } else if (method === 'QR') {
    trx.paymentNote = byId('qrNote').value.trim();
  } else {
    var member = findMember(uiState.debtMember);
    if (!member) {
      showToast('Pilih member untuk transaksi hutang.', true);
      byId('memberSearch').focus();
      return;
    }
    if (member.status === 'INACTIVE') {
      showToast('Member nonaktif tidak bisa berhutang.', true);
      return;
    }
    if (!pinVerifiedFor(member)) {
      revokePin();
      renderDebtMember();
      showToast('Verifikasi PIN member terlebih dahulu.', true);
      byId('debtPin').focus();
      return;
    }
    var remainingLimit = memberRemainingLimit(member);
    if (remainingLimit !== null && total > remainingLimit) {
      showToast('Melebihi plafon. Sisa plafon ' + formatRupiah(remainingLimit) + '.', true);
      return;
    }
    trx.memberId = member.id;
    trx.memberNo = member.memberNo;
    trx.debtorName = member.name;
    trx.debtorNote = byId('debtorNote').value.trim();
    trx.debtStatus = 'BELUM_LUNAS';
    trx.paidAt = null;
  }

  const ticket = cloud.session();
  if (!await saveChanges(() => cloud.pushSale(trx), trx.id)) {
    if (ticket !== cloud.session()) return;
    closePaymentSheet();
    resetPaymentFields();
    renderCart();
    if (pendingSaleId && cloud.canWrite()) await verifyPreviousSale();
    return;
  }
  uiState.cart = [];
  resetPaymentFields();
  closePaymentSheet();
  renderActivePage();
  showToast(method === 'CASH' && trx.changeAmount > 0
    ? trx.id + ' selesai. Kembalian ' + formatRupiah(trx.changeAmount)
    : trx.id + ' selesai.');
}
