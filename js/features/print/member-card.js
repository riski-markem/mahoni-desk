'use strict';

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
