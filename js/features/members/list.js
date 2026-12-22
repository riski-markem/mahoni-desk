'use strict';

function memberStatusBadge(member) {
  return member.status === 'INACTIVE'
    ? '<span class="badge badge-muted">Nonaktif</span>'
    : '<span class="badge badge-success">Aktif</span>';
}

function renderMembers() {
  var data = getData();
  var filter = byId('memberFilter').value;
  var query = byId('memberQuery').value.trim().toLowerCase();

  var rows = data.members.slice().sort(function (a, b) {
    return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1;
  }).filter(function (member) {
    if (filter === 'ACTIVE' && member.status === 'INACTIVE') return false;
    if (filter === 'INACTIVE' && member.status !== 'INACTIVE') return false;
    if (!query) return true;
    return [member.name, member.memberNo, member.nik, member.foundation, member.department]
      .join(' ').toLowerCase().indexOf(query) !== -1;
  });

  var balances = rows.length ? unpaidByMember(data.transactions) : null;
  byId('memberCount').textContent = data.members.length + ' member';
  byId('memberList').innerHTML = rows.length
    ? rows.map(function (member) {
        var id = safeId(member.id);
        var thumb = stockThumbnail(member.photo, member.name);
        var unpaid = balances.has(member.id) ? balances.get(member.id) : 0;
        var remaining = memberRemainingLimit(member, unpaid);
        var inactive = member.status === 'INACTIVE';
        return '<article class="stock-card' + (inactive ? ' is-inactive' : '') + '">' +
          '<div class="stock-main">' + thumb +
          '<div class="stock-info"><span class="stock-name">' + escapeHtml(member.name) + '</span>' +
          '<span class="stock-meta"><span class="badge badge-muted">' + escapeHtml(member.memberNo) + '</span>' + memberStatusBadge(member) + '</span>' +
          '<span class="stock-meta">' + escapeHtml(member.foundation) + (member.department ? ' · ' + escapeHtml(member.department) : '') + '</span></div></div>' +
          '<dl class="stat-grid">' +
          statCell('NIK', maskNik(member.nik)) +
          statCell('Plafon', member.limit ? formatRupiah(member.limit) : 'Tanpa batas') +
          statCell('Hutang belum lunas', formatRupiah(unpaid)) +
          statCell('Sisa plafon', remaining === null ? '-' : formatRupiah(remaining)) +
          '</dl>' +
          '<div class="stock-actions">' +
          '<button type="button" class="btn btn-small btn-ghost" onclick="editMember(\'' + id + '\')">Ubah</button>' +
          '<button type="button" class="btn btn-small btn-ghost" onclick="printMemberStatement(\'' + id + '\')">Riwayat</button>' +
          '<button type="button" class="btn btn-small btn-ghost" onclick="previewMemberCard(\'' + id + '\')">Kartu</button>' +
          '<button type="button" class="btn btn-small btn-ghost" onclick="toggleMemberStatus(\'' + id + '\')">' + (inactive ? 'Aktifkan' : 'Nonaktifkan') + '</button>' +
          '</div></article>';
      }).join('')
    : '<div class="empty">' + (data.members.length ? 'Tidak ada member yang cocok.' : 'Belum ada member terdaftar.') + '</div>';

  renderNameOptions('foundationList', data.members.map(function (row) { return row.foundation; }).filter(Boolean));

  if (!byId('memberId').value) byId('memberNoText').textContent = nextMemberNumber(data.members);
}
