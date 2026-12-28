'use strict';

const MEMBER_IMPORT_MAX = 500;
const MEMBER_HEADERS = {
  name: 'nama lengkap',
  nik: 'nik',
  foundation: 'yayasan',
  department: 'bagian',
  phone: 'no hp',
  limit: 'plafon hutang',
  pin: 'pin',
  status: 'status',
  note: 'catatan'
};

function pickMemberImport() {
  if (!canSave()) return;
  byId('memberImportFile').click();
}

function memberText(value) {
  return String(value === undefined ? '' : value).replace(/\s+/g, ' ').trim();
}

function parseMemberRows(rows) {
  const header = rows.find(row => row.number === 1);
  const columns = {};
  Object.keys(header ? header.cells : {}).forEach(function (column) {
    const label = memberText(header.cells[column]).toLowerCase();
    const field = Object.keys(MEMBER_HEADERS).find(key => MEMBER_HEADERS[key] === label);
    if (field) columns[field] = column;
  });
  if (Object.keys(columns).length !== Object.keys(MEMBER_HEADERS).length) {
    throw new Error('Judul kolom tidak sesuai. Gunakan template import member.');
  }

  const filled = rows.filter(row => row.number > 1 &&
    Object.values(columns).some(column => memberText(row.cells[column]) !== ''));
  if (!filled.length) throw new Error('Belum ada data di sheet Member.');
  if (filled.length > MEMBER_IMPORT_MAX) throw new Error('Maksimal ' + MEMBER_IMPORT_MAX + ' member sekali import.');

  const result = { members: [], errors: [], skipped: [] };
  const known = new Set(getData().members.map(member => memberText(member.nik).toLowerCase()));

  filled.forEach(function (row) {
    const read = field => row.cells[columns[field]];
    const name = memberText(read('name'));
    const nik = memberText(read('nik'));
    const foundation = memberText(read('foundation'));
    const pin = memberText(read('pin'));
    const status = memberText(read('status')).toLowerCase();
    const limit = importNumber(read('limit'));
    let phone = memberText(read('phone'));
    if (typeof read('phone') === 'number' && phone.charAt(0) === '8') phone = '0' + phone;

    const problems = [];
    if (!name) problems.push('nama');
    if (!nik || nik.length > 30 || (typeof read('nik') === 'number' && !Number.isSafeInteger(read('nik')))) problems.push('NIK');
    if (!foundation) problems.push('yayasan');
    if (!/^\d+$/.test(pin) || pin.length < PIN_MIN || pin.length > PIN_MAX) problems.push('PIN');
    if (limit !== null && !(limit < Math.pow(10, MONEY_MAX_DIGITS))) problems.push('plafon');
    if (status && status !== 'aktif' && status !== 'nonaktif') problems.push('status');

    if (problems.length) {
      result.errors.push('Baris ' + row.number + ': cek ' + problems.join(', '));
      return;
    }
    if (known.has(nik.toLowerCase())) {
      result.skipped.push(nik);
      return;
    }
    known.add(nik.toLowerCase());
    result.members.push({
      pin: pin,
      fields: {
        name: name,
        nik: nik,
        foundation: foundation,
        department: memberText(read('department')),
        phone: phone,
        limit: limit || 0,
        status: status === 'nonaktif' ? 'INACTIVE' : 'ACTIVE',
        note: memberText(read('note'))
      }
    });
  });
  return result;
}

function memberImportSummary(result) {
  const lines = [result.members.length + ' member baru siap diimport.'];
  if (result.skipped.length) lines.push(result.skipped.length + ' dilewati karena NIK sudah terdaftar.');
  if (result.errors.length) {
    lines.push(result.errors.length + ' baris bermasalah, tidak ikut diimport:');
    lines.push.apply(lines, result.errors.slice(0, 6));
    if (result.errors.length > 6) lines.push('dan ' + (result.errors.length - 6) + ' baris lainnya.');
  }
  return lines.join('\n');
}

async function handleMemberImport(event) {
  const input = event.target;
  const file = input.files && input.files[0];
  input.value = '';
  if (!file || !canSave()) return;

  let rows;
  let preview;
  try {
    if (file.size > IMPORT_MAX_BYTES) throw new Error('Ukuran file terlalu besar (maksimal 5 MB).');
    rows = await readSheetRows(await file.arrayBuffer());
    preview = parseMemberRows(rows);
  } catch (err) {
    showToast(err.constructor === Error ? err.message : 'File tidak bisa dibaca. Gunakan template .xlsx.', true);
    return;
  }

  if (!preview.members.length) {
    await openModal({ title: 'Tidak ada member baru', message: memberImportSummary(preview), confirmLabel: 'Tutup', showCancel: false });
    return;
  }
  const accepted = await confirmAction('Import member', memberImportSummary(preview), 'Import ' + preview.members.length + ' Member');
  if (!accepted || !canSave()) return;

  const ticket = cloud.session();
  let prepared;
  try {
    prepared = await Promise.all(parseMemberRows(rows).members.map(async function (entry) {
      const id = generateId('MBR');
      return Object.assign({ id: id, pinHash: await hashPin(id, entry.pin) }, entry.fields);
    }));
  } catch (err) {
    showToast(err.message, true);
    return;
  }
  if (!canSave() || ticket !== cloud.session()) return;

  const members = getData().members;
  const taken = new Set(members.map(member => memberText(member.nik).toLowerCase()));
  const fresh = prepared.filter(member => !taken.has(member.nik.toLowerCase()));
  if (!fresh.length) return showToast('Semua member sudah terdaftar.', true);
  fresh.forEach(function (member) {
    member.foundation = matchFoundation(member.foundation);
    member.memberNo = nextMemberNumber(members);
    member.createdAt = toLocalISO();
    members.push(member);
  });
  if (!await commit()) return;
  renderActivePage();
  showToast(fresh.length + ' member berhasil diimport.');
}
