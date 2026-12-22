'use strict';

function findMember(id) {
  if (!id) return null;
  return findRecord('members', id);
}

function matchFoundation(name) {
  var key = name.toLowerCase();
  var known = getData().members.find(function (member) {
    return String(member.foundation || '').toLowerCase() === key;
  });
  return known ? known.foundation : name;
}

function resetMemberForm() {
  resetEntryForm('member', 'Daftar Member Baru', 'Simpan Member');
  byId('memberNoText').textContent = nextMemberNumber(getData().members);
  byId('memberPinInput').placeholder = 'PIN ' + PIN_MIN + '-' + PIN_MAX + ' digit (wajib)';
}

function cancelEditMember() {
  resetMemberForm();
  setMemberView('list');
}

async function saveMember(event) {
  event.preventDefault();
  if (!canSave()) return;
  var data = getData();
  var editingId = byId('memberId').value;
  if (editingId && !editStillCurrent('member', findRecord('members', editingId))) return;
  var name = byId('memberName').value.trim().replace(/\s+/g, ' ');
  var nik = byId('memberNik').value.trim().replace(/\s+/g, ' ');
  var foundation = byId('memberFoundation').value.trim().replace(/\s+/g, ' ');
  var pin = byId('memberPinInput').value;

  if (!name) {
    showToast('Nama member wajib diisi.', true);
    byId('memberName').focus();
    return;
  }
  if (!nik) {
    showToast('NIK wajib diisi.', true);
    byId('memberNik').focus();
    return;
  }
  if (data.members.some(function (member) { return String(member.nik).toLowerCase() === nik.toLowerCase() && member.id !== editingId; })) {
    showToast('NIK sudah terdaftar sebagai member lain.', true);
    byId('memberNik').focus();
    return;
  }
  if (!foundation) {
    showToast('Yayasan wajib diisi.', true);
    byId('memberFoundation').focus();
    return;
  }
  if ((!editingId || pin) && (!/^\d+$/.test(pin) || pin.length < PIN_MIN || pin.length > PIN_MAX)) {
    showToast('PIN harus ' + PIN_MIN + '-' + PIN_MAX + ' digit angka.', true);
    byId('memberPinInput').focus();
    return;
  }

  var fields = {
    name: name,
    nik: nik,
    foundation: matchFoundation(foundation),
    department: byId('memberDept').value.trim(),
    phone: byId('memberPhone').value.trim(),
    limit: toAmount(byId('memberLimit').value),
    status: byId('memberStatus').value === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    note: byId('memberNote').value.trim()
  };
  var photo = uiState.photos.member;
  var target = editingId ? findMember(editingId) : null;
  if (editingId && !target) {
    showToast('Member tidak ditemukan.', true);
    return;
  }
  var memberId = target ? target.id : generateId('MBR');

  var ticket = cloud.session();
  var revision = cloud.revision();
  var finish = async function (pinHash) {
    if (!canSave() || ticket !== cloud.session()) return;
    if (revision !== cloud.revision()) return showToast('Data berubah. Periksa member kembali.', true);
    var current = editingId ? findMember(editingId) : null;
    if (current) {
      Object.assign(current, fields);
      if (pinHash) current.pinHash = pinHash;
      applyPhotoChange(current, photo);
    } else {
      var created = Object.assign({
        id: memberId,
        memberNo: nextMemberNumber(getData().members),
        createdAt: toLocalISO(),
        pinHash: pinHash
      }, fields);
      applyPhotoChange(created, photo);
      getData().members.push(created);
    }
    if (!await commit()) return;
    resetMemberForm();
    renderActivePage();
    setMemberView('list');
    showToast(editingId ? 'Member diperbarui.' : 'Member terdaftar.');
  };

  if (pin) {
    return hashPin(memberId, pin).then(finish).catch(function (err) {
      showToast(err.message, true);
    });
  } else {
    return finish('');
  }
}

function editMember(id) {
  var member = findMember(id);
  if (!member) return;
  rememberEdit('member', member);
  byId('memberId').value = member.id;
  byId('memberNoText').textContent = member.memberNo;
  byId('memberName').value = member.name;
  byId('memberNik').value = member.nik;
  byId('memberFoundation').value = member.foundation;
  byId('memberDept').value = member.department || '';
  byId('memberPhone').value = member.phone || '';
  setMoney('memberLimit', member.limit || 0);
  byId('memberStatus').value = member.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';
  byId('memberNote').value = member.note || '';
  byId('memberPinInput').value = '';
  byId('memberPinInput').placeholder = 'Kosongkan bila PIN tidak diubah';
  showEditControls('member', 'Ubah Data Member', member.photo);
  setMemberView('form');
}

function toggleMemberStatus(id) {
  var member = findMember(id);
  if (!member) return;
  var original = JSON.stringify(member);
  var activate = member.status === 'INACTIVE';
  confirmAction(
    activate ? 'Aktifkan member' : 'Nonaktifkan member',
    member.name + ' (' + member.memberNo + ')' + (activate ? ' bisa berhutang kembali.' : ' tidak bisa berhutang sampai diaktifkan lagi.'),
    activate ? 'Aktifkan' : 'Nonaktifkan',
    !activate
  ).then(async function (ok) {
    if (!canSave()) return;
    if (!ok) return;
    if (original !== JSON.stringify(findMember(id))) return showToast('Data berubah. Periksa kembali.', true);
    var current = findMember(id);
    if (!current) return;
    current.status = activate ? 'ACTIVE' : 'INACTIVE';
    if (!await commitRecord('members', current)) return;
    renderActivePage();
    showToast(activate ? 'Member diaktifkan.' : 'Member dinonaktifkan.');
  });
}
