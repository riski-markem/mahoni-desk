'use strict';

const IMPORT_MAX_ROWS = 1000;
const IMPORT_MAX_BYTES = 5 * 1024 * 1024;
const IMPORT_HEADERS = {
  name: 'nama produk',
  category: 'kategori',
  price: 'harga jual',
  cost: 'harga modal',
  stock: 'stok',
  minStock: 'stok minimum'
};

function pickProductImport() {
  if (!canSave()) return;
  byId('productImportFile').click();
}

async function inflateEntry(bytes, method) {
  if (method === 0) return new TextDecoder().decode(bytes);
  if (method !== 8 || typeof DecompressionStream === 'undefined') {
    throw new Error('Browser ini belum mendukung baca Excel. Perbarui Chrome atau Safari.');
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}

async function openXlsxArchive(buffer) {
  const view = new DataView(buffer);
  const invalid = new Error('File bukan Excel .xlsx yang valid.');
  let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw invalid;

  const entries = new Map();
  let offset = view.getUint32(end + 16, true);
  for (let i = view.getUint16(end + 10, true); i > 0; i -= 1) {
    const nameLength = view.getUint16(offset + 28, true);
    const local = view.getUint32(offset + 42, true);
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    entries.set(new TextDecoder().decode(new Uint8Array(buffer, offset + 46, nameLength)), {
      method: view.getUint16(offset + 10, true),
      bytes: new Uint8Array(buffer, start, view.getUint32(offset + 20, true))
    });
    offset += 46 + nameLength + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
  }

  return async function readXml(path) {
    const entry = entries.get(path);
    if (!entry) return null;
    const text = await inflateEntry(entry.bytes, entry.method);
    return new DOMParser().parseFromString(text, 'application/xml');
  };
}

function xmlNodes(node, tag) {
  return Array.from(node.getElementsByTagNameNS('*', tag));
}

function xmlText(node) {
  return xmlNodes(node, 't')
    .filter(t => t.parentNode.localName !== 'rPh')
    .map(t => t.textContent)
    .join('');
}

async function productSheetPath(readXml) {
  const workbook = await readXml('xl/workbook.xml');
  const rels = await readXml('xl/_rels/workbook.xml.rels');
  if (!workbook || !rels) throw new Error('File bukan Excel .xlsx yang valid.');
  const sheets = xmlNodes(workbook, 'sheet');
  const sheet = sheets.find(s => s.getAttribute('name').trim().toLowerCase() === 'produk') || sheets[0];
  const relId = sheet.getAttribute('r:id');
  const target = xmlNodes(rels, 'Relationship').find(r => r.getAttribute('Id') === relId).getAttribute('Target');
  return target.charAt(0) === '/' ? target.slice(1) : 'xl/' + target;
}

async function readSheetRows(buffer) {
  const readXml = await openXlsxArchive(buffer);
  const sheet = await readXml(await productSheetPath(readXml));
  if (!sheet) throw new Error('Sheet Produk tidak ditemukan.');
  const sharedXml = await readXml('xl/sharedStrings.xml');
  const shared = sharedXml ? xmlNodes(sharedXml, 'si').map(xmlText) : [];

  return xmlNodes(sheet, 'row').map(function (row) {
    const cells = {};
    xmlNodes(row, 'c').forEach(function (cell) {
      const column = cell.getAttribute('r').replace(/\d/g, '');
      const type = cell.getAttribute('t');
      const node = xmlNodes(cell, 'v')[0];
      let value = '';
      if (type === 'inlineStr') value = xmlText(cell);
      else if (node && type === 's') value = shared[Number(node.textContent)] || '';
      else if (node && (type === 'str' || type === 'e')) value = node.textContent;
      else if (node) value = Number(node.textContent);
      cells[column] = typeof value === 'string' ? value.trim() : value;
    });
    return { number: Number(row.getAttribute('r')), cells: cells };
  });
}

function importNumber(value) {
  if (value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isInteger(value) && value >= 0 ? value : NaN;
  const text = value.replace(/^rp\.?/i, '').replace(/\s/g, '');
  return /^(\d+|\d{1,3}(\.\d{3})+|\d{1,3}(,\d{3})+)$/.test(text) ? Number(text.replace(/[.,]/g, '')) : NaN;
}

function productNameKey(name) {
  return String(name).trim().replace(/\s+/g, ' ').toLowerCase();
}

function parseProductRows(rows) {
  const header = rows.find(row => row.number === 1);
  const columns = {};
  Object.keys(header ? header.cells : {}).forEach(function (column) {
    const label = productNameKey(header.cells[column]);
    const field = Object.keys(IMPORT_HEADERS).find(key => IMPORT_HEADERS[key] === label);
    if (field) columns[field] = column;
  });
  if (Object.keys(columns).length !== Object.keys(IMPORT_HEADERS).length) {
    throw new Error('Judul kolom tidak sesuai. Gunakan template import produk.');
  }

  const result = { products: [], errors: [], skipped: [] };
  const known = new Set(getData().cooperativeProducts.map(p => productNameKey(p.name)));
  const filled = rows.filter(row => row.number > 1 &&
    Object.values(columns).some(column => row.cells[column] !== undefined && row.cells[column] !== ''));
  if (!filled.length) throw new Error('Belum ada produk di sheet Produk.');
  if (filled.length > IMPORT_MAX_ROWS) throw new Error('Maksimal ' + IMPORT_MAX_ROWS + ' produk sekali import.');

  filled.forEach(function (row) {
    const read = field => row.cells[columns[field]];
    const name = String(read('name') === undefined ? '' : read('name')).replace(/\s+/g, ' ').trim();
    const categoryText = productNameKey(read('category') || '');
    const category = Object.keys(CATEGORY_LABELS).find(key => CATEGORY_LABELS[key].toLowerCase() === categoryText);
    const price = importNumber(read('price'));
    const cost = importNumber(read('cost'));
    const stock = importNumber(read('stock'));
    const minStock = importNumber(read('minStock'));
    const validMoney = n => n < Math.pow(10, MONEY_MAX_DIGITS);
    const validQty = n => n <= MAX_QTY;

    const problems = [];
    if (!name) problems.push('nama kosong');
    if (!category) problems.push('kategori');
    if (!(price > 0 && validMoney(price))) problems.push('harga jual');
    if (cost !== null && !validMoney(cost)) problems.push('harga modal');
    if (stock === null || !validQty(stock)) problems.push('stok');
    if (minStock !== null && !validQty(minStock)) problems.push('stok minimum');

    if (problems.length) {
      result.errors.push('Baris ' + row.number + ': cek ' + problems.join(', '));
      return;
    }
    if (known.has(productNameKey(name))) {
      result.skipped.push(name);
      return;
    }
    known.add(productNameKey(name));
    const product = { name: name, category: category, price: price, stock: stock, minStock: minStock || 0 };
    if (cost !== null) product.cost = cost;
    result.products.push(product);
  });
  return result;
}

function importSummary(result) {
  const lines = [result.products.length + ' produk baru siap diimport.'];
  if (result.skipped.length) lines.push(result.skipped.length + ' dilewati karena nama sudah ada.');
  if (result.errors.length) {
    lines.push(result.errors.length + ' baris bermasalah, tidak ikut diimport:');
    lines.push.apply(lines, result.errors.slice(0, 6));
    if (result.errors.length > 6) lines.push('dan ' + (result.errors.length - 6) + ' baris lainnya.');
  }
  return lines.join('\n');
}

async function handleProductImport(event) {
  const input = event.target;
  const file = input.files && input.files[0];
  input.value = '';
  if (!file || !canSave()) return;

  let rows;
  let preview;
  try {
    if (file.size > IMPORT_MAX_BYTES) throw new Error('Ukuran file terlalu besar (maksimal 5 MB).');
    rows = await readSheetRows(await file.arrayBuffer());
    preview = parseProductRows(rows);
  } catch (err) {
    const known = err.constructor === Error;
    showToast(known ? err.message : 'File tidak bisa dibaca. Gunakan template .xlsx.', true);
    return;
  }

  if (!preview.products.length) {
    await openModal({ title: 'Tidak ada produk baru', message: importSummary(preview), confirmLabel: 'Tutup', showCancel: false });
    return;
  }
  const accepted = await confirmAction('Import produk', importSummary(preview), 'Import ' + preview.products.length + ' Produk');
  if (!accepted || !canSave()) return;

  const fresh = parseProductRows(rows).products;
  if (!fresh.length) return showToast('Semua produk sudah ada.', true);
  const data = getData();
  fresh.forEach(function (product) {
    data.cooperativeProducts.push(Object.assign({ id: generateId('PRD') }, product));
  });
  if (!await commit()) return;
  renderActivePage();
  showToast(fresh.length + ' produk berhasil diimport.');
}
