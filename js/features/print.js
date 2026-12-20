'use strict';

var PRINT_PAGE_WIDTH_MM = 186;
var PRINT_PAGE_HEIGHT_MM = 273;
var PRINT_MIN_SCALE = 0.4;

function fitPrintDocument(root) {
  var doc = root.firstElementChild;
  if (!doc || !window.CSS || !CSS.supports || !CSS.supports('zoom', '1')) return;
  var pixelsPerMm = 96 / 25.4;
  var available = PRINT_PAGE_HEIGHT_MM * pixelsPerMm - 6;
  root.style.cssText = 'display: block; position: absolute; left: -10000px; top: 0; visibility: hidden; width: ' + Math.floor(PRINT_PAGE_WIDTH_MM * pixelsPerMm) + 'px';
  var scale = 1;
  var height = doc.getBoundingClientRect().height;
  for (var pass = 0; pass < 4 && height > available && scale > PRINT_MIN_SCALE; pass++) {
    scale = Math.max(PRINT_MIN_SCALE, scale * available / height * 0.98);
    doc.style.zoom = scale.toFixed(3);
    height = doc.getBoundingClientRect().height;
  }
  root.style.cssText = '';
}

function printDocument(html, fitOnePage) {
  var root = byId('printRoot');
  root.innerHTML = html;
  if (fitOnePage) fitPrintDocument(root);
  var cleanup = function () {
    root.innerHTML = '';
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  setTimeout(function () { window.print(); }, 80);
}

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
      var key = [pay.at, pay.method, pay.note || '', pay.voidedAt || ''].join('|');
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

function memberQrSvg(text) {
  if (typeof qrcode === 'undefined') return '';
  var qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
}

function memberCardMarkup(member) {
  var qr = memberQrSvg(member.memberNo);
  if (!qr) return '';
  var photo = safePhoto(member.photo);
  var avatar = photo
    ? '<img class="member-card-photo" alt="" src="' + photo + '">'
    : '<span class="member-card-photo" aria-hidden="true">' + escapeHtml(member.name.trim().charAt(0).toUpperCase()) + '</span>';

  return '<article class="member-card">' +
    '<header class="member-card-head">' +
    '<img class="member-card-logo" src="' + REPORT_LOGO_URL + '" alt="">' +
    '<div class="member-card-title"><strong>' + escapeHtml(APP_NAME) + '</strong><span>' + escapeHtml(ORG_NAME) + '</span></div>' +
    '</header>' +
    '<div class="member-card-body">' + avatar +
    '<div class="member-card-info"><strong>' + escapeHtml(member.name) + '</strong>' +
    '<span class="member-card-no">' + escapeHtml(member.memberNo) + '</span>' +
    '<span>' + escapeHtml(member.foundation) + '</span>' +
    (member.department ? '<span>' + escapeHtml(member.department) + '</span>' : '') + '</div>' +
    '<div class="member-card-qr">' + qr + '</div></div>' +
    '<footer class="member-card-foot">Kartu Member · tunjukkan kartu dan PIN saat berhutang</footer>' +
    '</article>';
}

function printMemberCard(id) {
  var member = findMember(id);
  if (!member) return;
  var card = memberCardMarkup(member);
  if (!card) {
    showToast('Pembuat QR belum termuat. Muat ulang aplikasi.', true);
    return;
  }
  printDocument(
    '<section class="print-card-sheet">' + card +
    '<p class="print-hint">Cetak dengan skala 100%, lalu gunting mengikuti garis kartu.</p>' +
    '</section>'
  );
}

function fitMemberCardPreview() {
  var root = byId('cardPreviewRoot');
  if (!root) return;
  var card = root.querySelector('.member-card');
  var frame = root.querySelector('.card-preview-frame');
  card.style.transform = 'none';
  var width = card.offsetWidth;
  var height = card.offsetHeight;
  var scale = Math.min((root.clientWidth - 32) / width, (root.clientHeight - 104) / height, 3);
  card.style.transformOrigin = 'top left';
  card.style.transform = 'scale(' + scale + ')';
  frame.style.width = Math.round(width * scale) + 'px';
  frame.style.height = Math.round(height * scale) + 'px';
}

function onMemberCardPreviewKey(event) {
  if (event.key === 'Escape') closeMemberCardPreview();
}

function closeMemberCardPreview() {
  var root = byId('cardPreviewRoot');
  if (!root) return;
  root.remove();
  window.removeEventListener('resize', fitMemberCardPreview);
  document.removeEventListener('keydown', onMemberCardPreviewKey);
}

function printPreviewedCard(id) {
  closeMemberCardPreview();
  printMemberCard(id);
}

function previewMemberCard(id) {
  var member = findMember(id);
  if (!member) return;
  var card = memberCardMarkup(member);
  if (!card) {
    showToast('Pembuat QR belum termuat. Muat ulang aplikasi.', true);
    return;
  }
  closeMemberCardPreview();
  var root = document.createElement('div');
  root.id = 'cardPreviewRoot';
  root.className = 'card-preview';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Pratinjau kartu member');
  root.innerHTML = '<div class="card-preview-frame">' + card + '</div>' +
    '<div class="card-preview-actions">' +
    '<button type="button" class="btn btn-ghost card-preview-close" onclick="closeMemberCardPreview()">Tutup</button>' +
    '<button type="button" class="btn btn-primary card-preview-print" onclick="printPreviewedCard(\'' + safeId(member.id) + '\')">Cetak</button>' +
    '</div>';
  root.addEventListener('click', function (event) {
    if (event.target === root) closeMemberCardPreview();
  });
  document.body.appendChild(root);
  fitMemberCardPreview();
  window.addEventListener('resize', fitMemberCardPreview);
  document.addEventListener('keydown', onMemberCardPreviewKey);
  root.querySelector('.card-preview-close').focus();
}