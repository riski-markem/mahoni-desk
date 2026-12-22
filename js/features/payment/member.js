'use strict';

function searchMembers() {
  var query = byId('memberSearch').value.trim().toLowerCase();
  var box = byId('memberResults');
  if (!query) {
    box.innerHTML = '';
    return;
  }
  var matches = getData().members.filter(function (member) {
    return [member.name, member.memberNo].join(' ').toLowerCase().indexOf(query) !== -1;
  }).sort(function (a, b) {
    return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1;
  }).slice(0, 6);
  box.innerHTML = matches.length
    ? matches.map(function (member) {
        var inactive = member.status === 'INACTIVE';
        return '<button type="button" class="member-option"' + (inactive ? ' disabled' : '') + ' onclick="pickMember(\'' + safeId(member.id) + '\')">' +
          '<strong>' + escapeHtml(member.name) + '</strong>' +
          '<span>' + escapeHtml(member.memberNo) + ' · ' + escapeHtml(member.foundation) + (inactive ? ' · Nonaktif' : '') + '</span></button>';
      }).join('')
    : '<div class="empty">Member tidak ditemukan. Daftarkan dulu di menu Member.</div>';
}

function pickMember(id) {
  var member = findMember(id);
  if (!member || member.status === 'INACTIVE') return;
  uiState.debtMember = member.id;
  revokePin();
  uiState.pinFails = 0;
  byId('memberSearch').value = '';
  byId('memberResults').innerHTML = '';
  byId('debtPin').value = '';
  renderDebtMember();
  byId('debtPin').focus();
}

function clearPickedMember() {
  uiState.debtMember = null;
  revokePin();
  uiState.pinFails = 0;
  byId('debtPin').value = '';
  renderDebtMember();
  byId('memberSearch').focus();
}

function renderDebtMember() {
  var member = findMember(uiState.debtMember);
  if (uiState.debtVerified && !pinVerifiedFor(member)) revokePin();
  byId('memberSearchWrap').hidden = !!member;
  byId('memberPicked').hidden = !member;
  if (!member) {
    byId('memberPickedInfo').innerHTML = '';
    return;
  }
  var remaining = memberRemainingLimit(member);
  byId('memberPickedInfo').innerHTML =
    '<strong>' + escapeHtml(member.name) + '</strong>' +
    '<span>' + escapeHtml(member.memberNo) + ' · ' + escapeHtml(member.foundation) + '</span>' +
    '<span>Sisa plafon: ' + (remaining === null ? 'Tanpa batas' : formatRupiah(remaining)) + '</span>';
  byId('debtPinRow').hidden = uiState.debtVerified;
  byId('debtVerified').hidden = !uiState.debtVerified;
}
