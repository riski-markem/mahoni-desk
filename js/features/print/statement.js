'use strict';

function memberDebtRows(memberId) {
  return getData().transactions.filter(function (trx) {
    return trx.paymentMethod === 'HUTANG' && trx.memberId === memberId;
  }).sort(function (a, b) {
    return a.timestamp < b.timestamp ? -1 : 1;
  });
}

function trxItemsText(trx) {
  return (trx.items || []).map(function (item) {
    return escapeHtml(item.name) + ' ×' + item.qty + ' @' + formatRupiah(item.price);
  }).join('<br>');
}

function debtPaymentHistoryMarkup(rows) {
  var groups = new Map();
  rows.forEach(function (trx) {
    (trx.debtPayments || []).forEach(function (pay) {
      var key = debtPaymentKey(pay);
      var group = groups.get(key);
      if (group) group.amount += pay.amount;
      else groups.set(key, { at: pay.at, method: pay.method, note: pay.note || '', voidedAt: pay.voidedAt || '', amount: pay.amount });
    });
  });
  var list = Array.from(groups.values()).sort(function (a, b) {
    return a.at < b.at ? -1 : 1;
  });
  if (!list.length) return '';
  var body = list.map(function (pay, index) {
    return '<tr>' +
      '<td>' + (index + 1) + '</td>' +
      '<td>' + formatDateTime(pay.at) + '</td>' +
      '<td>' + escapeHtml(DEBT_METHOD_LABELS[pay.method] || pay.method) + (pay.note ? '<br><small>' + escapeHtml(pay.note) + '</small>' : '') +
      (pay.voidedAt ? '<br><small>Dibatalkan ' + formatDateTime(pay.voidedAt) + '</small>' : '') + '</td>' +
      '<td class="num">' + (pay.voidedAt ? '<s>' + formatRupiah(pay.amount) + '</s>' : formatRupiah(pay.amount)) + '</td>' +
      '</tr>';
  }).join('');
  return '<h2 class="print-section">Riwayat Pembayaran</h2>' +
    '<table class="print-table"><thead><tr><th>No</th><th>Tanggal</th><th>Cara Bayar</th><th class="num">Nominal</th></tr></thead>' +
    '<tbody>' + body + '</tbody></table>';
}

function printMemberStatement(id) {
  var member = findMember(id);
  if (!member) return;
  var rows = memberDebtRows(member.id);
  if (!rows.length) {
    showToast('Member ini belum punya transaksi hutang.', true);
    return;
  }
  var unpaid = 0;
  var paid = 0;
  rows.forEach(function (trx) {
    paid += debtPaidAmount(trx);
    unpaid += debtRemaining(trx);
  });

  var body = rows.map(function (trx, index) {
    var remaining = debtRemaining(trx);
    var status = remaining === 0
      ? 'Lunas<br><small>' + formatDateOnly(trx.paidAt) + '</small>'
      : debtPaidAmount(trx) > 0
        ? 'Sebagian<br><small>Sisa ' + formatRupiah(remaining) + '</small>'
        : 'Belum lunas';
    return '<tr>' +
      '<td>' + (index + 1) + '</td>' +
      '<td>' + formatDateTime(trx.timestamp) + '<br><small>' + escapeHtml(trx.id) + ' · ' + shiftLabelOf(trx.shiftId) + '</small></td>' +
      '<td>' + trxItemsText(trx) + (trx.debtorNote ? '<br><small>Catatan: ' + escapeHtml(trx.debtorNote) + '</small>' : '') + '</td>' +
      '<td class="num">' + formatRupiah(trx.totalAmount) + '</td>' +
      '<td>' + status + '</td>' +
      '</tr>';
  }).join('');

  printDocument(
    '<section class="print-doc">' +
    '<header class="print-head print-brand">' +
    '<img class="print-logo" src="' + REPORT_LOGO_URL + '" alt="">' +
    '<div><h1>Riwayat Hutang Member</h1><p>' + escapeHtml(APP_NAME) + ' · ' + escapeHtml(ORG_NAME) + '</p></div>' +
    '</header>' +
    '<dl class="print-meta">' +
    '<div><dt>Nama</dt><dd>' + escapeHtml(member.name) + '</dd></div>' +
    '<div><dt>No. Member</dt><dd>' + escapeHtml(member.memberNo) + '</dd></div>' +
    '<div><dt>NIK</dt><dd>' + escapeHtml(maskNik(member.nik)) + '</dd></div>' +
    '<div><dt>Yayasan</dt><dd>' + escapeHtml(member.foundation) + '</dd></div>' +
    '<div><dt>Bagian</dt><dd>' + escapeHtml(member.department || '-') + '</dd></div>' +
    '<div><dt>Dicetak</dt><dd>' + formatDateTime(toLocalISO()) + '</dd></div>' +
    '</dl>' +
    '<table class="print-table"><thead><tr><th>No</th><th>Tanggal</th><th>Rincian Barang</th><th class="num">Nominal</th><th>Status</th></tr></thead>' +
    '<tbody>' + body + '</tbody></table>' +
    debtPaymentHistoryMarkup(rows) +
    '<div class="print-total">' +
    '<div><span>Total hutang</span><strong>' + formatRupiah(paid + unpaid) + '</strong></div>' +
    '<div><span>Sudah dibayar</span><strong>' + formatRupiah(paid) + '</strong></div>' +
    '<div class="is-due"><span>Sisa hutang</span><strong>' + formatRupiah(unpaid) + '</strong></div>' +
    '</div>' +
    '<div class="print-sign"><div><span>Kasir</span></div><div><span>' + escapeHtml(member.name) + '</span></div></div>' +
    '</section>',
    true
  );
}
