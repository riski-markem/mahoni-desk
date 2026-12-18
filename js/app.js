'use strict';

const QUICK_CASH_STEPS = [5000, 10000, 20000, 50000, 100000];
const MAX_QTY = 100000;
const QUICK_LIMIT = 9;
const PHOTO_SIZE = 256;
const PHOTO_QUALITY = 0.75;
const CATEGORY_LABELS = { MINUMAN: 'Minuman', MAKANAN: 'Makanan', ROKOK: 'Rokok' };

const uiState = {
  cart: [],
  payment: 'CASH',
  category: 'quick',
  searchOpen: false,
  stickCart: false,
  photos: { product: undefined, consign: undefined, member: undefined },
  debtMemberId: '',
  installPrompt: null,
  installed: false,
  modal: null,
  toastTimer: null
};

function byId(id) {
  return document.getElementById(id);
}

function escapeHtml(value) {
  var map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value === null || value === undefined ? '' : value).replace(/[&<>"']/g, function (c) {
    return map[c];
  });
}

function safeId(id) {
  return String(id).replace(/[^A-Za-z0-9_-]/g, '');
}

function toAmount(value) {
  var number = Math.round(Number(value));
  return isFinite(number) && number > 0 ? number : 0;
}

var salesCache = { key: '', counts: {} };

function safePhoto(value) {
  return typeof value === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(value) ? value : '';
}

function thumbHtml(photo) {
  var src = safePhoto(photo);
  return src ? '<img class="thumb" alt="" src="' + src + '">' : '';
}

function compressPhoto(file) {
  return new Promise(function (resolve, reject) {
    if (!file.type || file.type.indexOf('image/') !== 0) {
      reject(new Error('File harus berupa gambar.'));
      return;
    }
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      URL.revokeObjectURL(url);
      var canvas = document.createElement('canvas');
      canvas.width = PHOTO_SIZE;
      canvas.height = PHOTO_SIZE;
      var ctx = canvas.getContext('2d');
      var side = Math.min(img.naturalWidth, img.naturalHeight);
      var sx = (img.naturalWidth - side) / 2;
      var sy = (img.naturalHeight - side) / 2;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
      ctx.drawImage(img, sx, sy, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
      resolve(canvas.toDataURL('image/jpeg', PHOTO_QUALITY));
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      reject(new Error('Foto tidak bisa dibaca. Coba format JPG atau PNG.'));
    };
    img.src = url;
  });
}

function showPhotoPreview(target, src) {
  var preview = byId(target + 'PhotoPreview');
  if (src) {
    preview.src = src;
  } else {
    preview.removeAttribute('src');
  }
  preview.hidden = !src;
  byId(target + 'PhotoClear').hidden = !src;
}

function handlePhotoInput(event, target) {
  var input = event.target;
  var file = input.files && input.files[0];
  if (!file) return;
  compressPhoto(file).then(function (dataUrl) {
    uiState.photos[target] = dataUrl;
    showPhotoPreview(target, dataUrl);
  }).catch(function (err) {
    showToast(err.message, true);
  }).then(function () {
    input.value = '';
  });
}

function clearPhoto(target) {
  uiState.photos[target] = '';
  byId(target + 'Photo').value = '';
  showPhotoPreview(target, '');
}

function resetPhotoField(target) {
  uiState.photos[target] = undefined;
  byId(target + 'Photo').value = '';
  showPhotoPreview(target, '');
}

function guessCategory(name) {
  var text = String(name || '').toLowerCase();
  if (/rokok|kretek|filter|surya|sampoerna|djarum|marlboro|gudang garam|mild/.test(text)) return 'ROKOK';
  if (/teh|kopi|mineral|\bair\b|susu|jus|nipis|madu|\bes\b|cola|soda|minum|energi|pocari|mizone|aqua/.test(text)) return 'MINUMAN';
  return 'MAKANAN';
}

function productCategory(product) {
  return CATEGORY_LABELS[product.category] ? product.category : guessCategory(product.name);
}

function getSalesCounts() {
  var list = getData().transactions;
  var key = list.length + ':' + (list.length ? list[list.length - 1].id : '');
  if (salesCache.key === key) return salesCache.counts;
  var counts = {};
  list.forEach(function (trx) {
    trx.items.forEach(function (line) {
      if (line.type === 'COOP') counts[line.refId] = (counts[line.refId] || 0) + line.qty;
    });
  });
  salesCache = { key: key, counts: counts };
  return counts;
}

function quickProducts() {
  var products = getData().cooperativeProducts;
  var picked = products.filter(function (p) { return p.quick; });
  var slots = QUICK_LIMIT - picked.length;
  if (slots <= 0) return picked;
  var counts = getSalesCounts();
  var auto = products.filter(function (p) {
    return !p.quick && p.stock > 0 && counts[p.id] > 0;
  }).sort(function (a, b) {
    return counts[b.id] - counts[a.id];
  }).slice(0, slots);
  return picked.concat(auto);
}

function todayDate() {
  return toLocalISO().slice(0, 10);
}

function formatDateTime(iso) {
  if (!iso) return '-';
  return iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) + ' ' + iso.slice(11, 16);
}

function formatDateOnly(iso) {
  if (!iso) return '-';
  return iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);
}

function signedRupiah(value) {
  return (value > 0 ? '+' : '') + formatRupiah(value);
}

function showToast(message, isError) {
  var node = byId('toast');
  node.textContent = message;
  node.classList.toggle('is-error', !!isError);
  node.classList.add('is-visible');
  clearTimeout(uiState.toastTimer);
  uiState.toastTimer = setTimeout(function () {
    node.classList.remove('is-visible');
  }, isError ? 4200 : 2600);
}

function commit() {
  if (!saveData(getData())) {
    showToast('Data belum tersambung ke server. Coba lagi sesaat.', true);
    return false;
  }
  return true;
}

function openModal(options) {
  return new Promise(function (resolve) {
    if (uiState.modal) closeModal(false);
    var confirmBtn = byId('modalConfirm');
    var cancelBtn = byId('modalCancel');
    byId('modalTitle').textContent = options.title || '';
    byId('modalMessage').textContent = options.message || '';
    confirmBtn.textContent = options.confirmLabel || 'OK';
    confirmBtn.className = 'btn ' + (options.danger ? 'btn-danger' : 'btn-primary');
    cancelBtn.textContent = options.cancelLabel || 'Batal';
    cancelBtn.hidden = options.showCancel === false;

    var wrapper = null;
    var input = null;
    if (options.input) {
      wrapper = document.createElement('div');
      wrapper.className = 'field';
      wrapper.style.marginTop = '12px';
      input = document.createElement('input');
      input.type = 'number';
      input.className = 'input';
      input.inputMode = 'numeric';
      input.min = String(options.input.min);
      input.max = String(options.input.max);
      input.value = options.input.value === undefined ? '' : String(options.input.value);
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') {
          event.preventDefault();
          closeModal(true);
        }
      });
      wrapper.appendChild(input);
      byId('modalMessage').insertAdjacentElement('afterend', wrapper);
    }

    uiState.modal = { resolve: resolve, input: input, wrapper: wrapper, options: options };
    byId('modalRoot').hidden = false;
    (input || confirmBtn).focus();
    if (input) input.select();
  });
}

function closeModal(accepted) {
  var modal = uiState.modal;
  if (!modal) return;
  var result = !!accepted;

  if (modal.input) {
    result = null;
    if (accepted) {
      var number = Number(modal.input.value);
      var limits = modal.options.input;
      if (modal.input.value === '' || !isFinite(number) || Math.floor(number) !== number || number < limits.min || number > limits.max) {
        showToast('Isi angka antara ' + limits.min + ' dan ' + limits.max + '.', true);
        modal.input.focus();
        return;
      }
      result = number;
    }
  }

  if (modal.wrapper && modal.wrapper.parentNode) modal.wrapper.parentNode.removeChild(modal.wrapper);
  byId('modalRoot').hidden = true;
  uiState.modal = null;
  modal.resolve(result);
}

function confirmAction(title, message, confirmLabel, danger) {
  return openModal({ title: title, message: message, confirmLabel: confirmLabel || 'Ya, lanjut', danger: !!danger });
}

function getActiveShift() {
  return getData().shifts.find(function (shift) {
    return shift.status === 'OPEN';
  }) || null;
}

function findShift(id) {
  return getData().shifts.find(function (shift) {
    return shift.id === id;
  }) || null;
}

function consignRemaining(item) {
  return Math.max(0, item.initialQty - item.soldQty - item.returnedQty);
}

function isConsignSellable(item) {
  return item.status !== 'RETURNED' && consignRemaining(item) > 0;
}

function isLowStock(product) {
  return product.stock <= product.minStock;
}

function shiftTotals(shiftId) {
  var totals = { cash: 0, qr: 0, hutang: 0, coop: 0, consignment: 0, consignPayable: 0, consignProfit: 0, total: 0, count: 0 };
  getData().transactions.forEach(function (trx) {
    if (trx.shiftId !== shiftId) return;
    totals.count += 1;
    totals.total += trx.totalAmount;
    if (trx.paymentMethod === 'CASH') totals.cash += trx.totalAmount;
    else if (trx.paymentMethod === 'QR') totals.qr += trx.totalAmount;
    else if (trx.paymentMethod === 'HUTANG') totals.hutang += trx.totalAmount;
    trx.items.forEach(function (line) {
      var value = line.price * line.qty;
      if (line.type === 'COOP') {
        totals.coop += value;
        return;
      }
      totals.consignment += value;
      if (typeof line.cost === 'number') {
        totals.consignPayable += line.cost * line.qty;
        totals.consignProfit += (line.price - line.cost) * line.qty;
      }
    });
  });
  return totals;
}

function expectedCash(shift, totals) {
  return shift.openingCash + totals.cash;
}

function lookupItem(type, refId) {
  var data = getData();
  if (type === 'COOP') {
    var product = data.cooperativeProducts.find(function (p) { return p.id === refId; });
    if (!product) return null;
    return { name: product.name, price: product.price, available: product.stock, sub: 'Koperasi' };
  }
  var item = data.consignmentItems.find(function (c) { return c.id === refId; });
  if (!item) return null;
  return {
    name: item.itemName,
    price: item.price,
    available: isConsignSellable(item) ? consignRemaining(item) : 0,
    sub: 'Titipan ' + item.depositorName,
    cost: item.costPrice
  };
}

function syncCart() {
  var lines = [];
  var kept = [];
  uiState.cart.forEach(function (entry) {
    var ref = lookupItem(entry.type, entry.refId);
    if (!ref || ref.available < 1) return;
    var qty = Math.min(entry.qty, ref.available);
    kept.push({ type: entry.type, refId: entry.refId, qty: qty });
    lines.push({ type: entry.type, refId: entry.refId, qty: qty, name: ref.name, price: ref.price, available: ref.available, sub: ref.sub, cost: ref.cost });
  });
  uiState.cart = kept;
  return lines;
}

function cartTotal(lines) {
  return lines.reduce(function (sum, line) {
    return sum + line.price * line.qty;
  }, 0);
}

function cartQtyOf(type, refId) {
  var found = uiState.cart.find(function (entry) {
    return entry.type === type && entry.refId === refId;
  });
  return found ? found.qty : 0;
}

function switchTab(name) {
  document.querySelectorAll('.page').forEach(function (page) {
    page.classList.toggle('is-active', page.id === 'page-' + name);
  });
  document.querySelectorAll('.tab').forEach(function (tab) {
    tab.classList.toggle('is-active', tab.getAttribute('data-tab') === name);
  });
  document.body.classList.toggle('kasir-mode', name === 'kasir');
  window.scrollTo(0, 0);
  renderAll();
}

function updateClock() {
  byId('clockText').textContent = new Date().toLocaleString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function renderShiftState() {
  var shift = getActiveShift();
  var badge = byId('shiftBadge');
  if (shift) {
    badge.textContent = 'Shift ' + shift.shiftNumber + ' • ' + shift.cashierName;
    badge.className = 'shift-badge shift-open';
  } else {
    badge.textContent = 'Shift belum dibuka';
    badge.className = 'shift-badge shift-closed';
  }
  byId('noShiftNotice').hidden = !!shift;
}

function renderLowStock() {
  var low = getData().cooperativeProducts.filter(isLowStock);
  var banner = byId('lowStockBanner');
  banner.hidden = low.length === 0;
  byId('lowStockList').textContent = low.map(function (p) {
    return p.name + ' (' + p.stock + ')';
  }).join(', ');
  byId('lowStockCount').textContent = low.length + ' menipis';
}

function setCategory(category) {
  uiState.category = category;
  byId('catalogSearch').value = '';
  document.querySelectorAll('.chip[data-category]').forEach(function (chip) {
    chip.classList.toggle('is-active', chip.getAttribute('data-category') === category);
  });
  renderCatalog();
  byId('catalogGrid').scrollTop = 0;
}

function toggleSearch() {
  uiState.searchOpen = !uiState.searchOpen;
  var input = byId('catalogSearch');
  byId('searchWrap').hidden = !uiState.searchOpen;
  byId('searchToggle').classList.toggle('is-active', uiState.searchOpen);
  if (uiState.searchOpen) {
    input.focus();
  } else {
    input.value = '';
  }
  renderCatalog();
}

function coopTile(product) {
  var inCart = cartQtyOf('COOP', product.id);
  var disabled = product.stock < 1 || inCart >= product.stock;
  var photo = safePhoto(product.photo);
  var classes = 'catalog-item' + (photo ? ' has-photo' : '') + (isLowStock(product) ? ' is-low' : '') + (inCart ? ' is-picked' : '');
  var name = '<span class="catalog-name">' + escapeHtml(product.name) + '</span>';
  var price = '<span class="catalog-price">' + formatRupiah(product.price) + '</span>';
  var stockText = product.stock < 1 ? 'Habis' : 'Sisa ' + product.stock;
  var foot = '<span class="catalog-foot">' + price + '<span class="catalog-stock">' + stockText + '</span></span>';
  return '<button type="button" class="' + classes + '"' + (disabled ? ' disabled' : '') +
    ' onclick="addToCart(\'COOP\', \'' + safeId(product.id) + '\')">' +
    (inCart ? '<span class="catalog-qty">' + inCart + '</span>' : '') +
    (photo
      ? '<span class="catalog-media"><img class="catalog-photo" alt="" src="' + photo + '"><span class="catalog-pill">' + stockText + '</span></span>' +
        '<span class="catalog-info">' + name + price + '</span>'
      : name + foot) +
    '</button>';
}

function consignTile(item) {
  var remaining = consignRemaining(item);
  var inCart = cartQtyOf('CONSIGNMENT', item.id);
  var disabled = inCart >= remaining;
  var photo = safePhoto(item.photo);
  var classes = 'catalog-item' + (photo ? ' has-photo' : '') + (inCart ? ' is-picked' : '');
  var name = '<span class="catalog-name">' + escapeHtml(item.itemName) + '</span>';
  var owner = '<span class="catalog-stock">oleh ' + escapeHtml(item.depositorName) + '</span>';
  var price = '<span class="catalog-price">' + formatRupiah(item.price) + '</span>';
  var foot = '<span class="catalog-foot">' + price + '<span class="catalog-stock">Sisa ' + remaining + '</span></span>';
  return '<button type="button" class="' + classes + '"' + (disabled ? ' disabled' : '') +
    ' title="' + escapeHtml('Titipan ' + item.depositorName) + '"' +
    ' onclick="addToCart(\'CONSIGNMENT\', \'' + safeId(item.id) + '\')">' +
    (inCart ? '<span class="catalog-qty">' + inCart + '</span>' : '') +
    (photo
      ? '<span class="catalog-media"><img class="catalog-photo" alt="" src="' + photo + '"><span class="catalog-pill">Sisa ' + remaining + '</span></span>' +
        '<span class="catalog-info">' + name + price + owner + '</span>'
      : name + owner + foot) +
    '</button>';
}

function renderCatalog() {
  var data = getData();
  var grid = byId('catalogGrid');
  var previousScroll = grid.scrollTop;
  var query = byId('catalogSearch').value.trim().toLowerCase();
  var tiles = [];
  var hint = 'Tidak ada item di kategori ini.';

  if (query) {
    hint = 'Tidak ada item yang cocok.';
    data.cooperativeProducts.forEach(function (product) {
      if (product.name.toLowerCase().indexOf(query) !== -1) tiles.push(coopTile(product));
    });
    data.consignmentItems.forEach(function (item) {
      if (!isConsignSellable(item)) return;
      if ((item.itemName + ' ' + item.depositorName).toLowerCase().indexOf(query) !== -1) tiles.push(consignTile(item));
    });
  } else if (uiState.category === 'quick') {
    hint = 'Belum ada menu cepat. Bintangi produk di tab Stok, atau mulai berjualan agar barang terlaris muncul di sini.';
    quickProducts().forEach(function (product) { tiles.push(coopTile(product)); });
  } else if (uiState.category === 'TITIPAN') {
    hint = 'Belum ada titipan aktif.';
    data.consignmentItems.forEach(function (item) {
      if (isConsignSellable(item)) tiles.push(consignTile(item));
    });
  } else {
    data.cooperativeProducts.forEach(function (product) {
      if (productCategory(product) === uiState.category) tiles.push(coopTile(product));
    });
  }

  grid.innerHTML = tiles.length
    ? tiles.join('')
    : '<div class="empty" style="grid-column: 1 / -1">' + escapeHtml(hint) + '</div>';
  grid.scrollTop = previousScroll;
}

function addToCart(type, refId) {
  var ref = lookupItem(type, refId);
  if (!ref || ref.available < 1) {
    showToast('Item tidak tersedia.', true);
    return;
  }
  var entry = uiState.cart.find(function (e) {
    return e.type === type && e.refId === refId;
  });
  if (entry) {
    if (entry.qty >= ref.available) {
      showToast('Stok tidak mencukupi.', true);
      return;
    }
    entry.qty += 1;
  } else {
    uiState.cart.push({ type: type, refId: refId, qty: 1 });
  }
  uiState.stickCart = true;
  renderCatalog();
  renderCart();
}

function changeQty(index, delta) {
  var entry = uiState.cart[index];
  if (!entry) return;
  var ref = lookupItem(entry.type, entry.refId);
  var next = entry.qty + delta;
  if (next < 1) {
    uiState.cart.splice(index, 1);
  } else if (ref && next > ref.available) {
    showToast('Stok tidak mencukupi.', true);
    return;
  } else {
    entry.qty = next;
  }
  renderCatalog();
  renderCart();
}

function clearCart() {
  uiState.cart = [];
  renderCatalog();
  renderCart();
}

function renderCart() {
  var lines = syncCart();
  var total = cartTotal(lines);
  var count = lines.reduce(function (sum, line) { return sum + line.qty; }, 0);
  var list = byId('cartList');
  var previousScroll = list.scrollTop;

  byId('cartCount').textContent = String(count);
  byId('cartTotal').textContent = formatRupiah(total);
  byId('payTotal').textContent = formatRupiah(total);

  list.innerHTML = lines.length
    ? lines.map(function (line, index) {
        return '<div class="cart-row">' +
          '<div class="cart-row-info"><div class="cart-row-name">' + escapeHtml(line.name) + '</div>' +
          '<div class="cart-row-sub">' + formatRupiah(line.price) +
          (line.type === 'CONSIGNMENT' ? ' • ' + escapeHtml(line.sub) : '') + '</div></div>' +
          '<div class="qty-controls">' +
          '<button type="button" class="qty-btn" aria-label="Kurangi" onclick="changeQty(' + index + ', -1)">−</button>' +
          '<span class="qty-value">' + line.qty + '</span>' +
          '<button type="button" class="qty-btn" aria-label="Tambah" onclick="changeQty(' + index + ', 1)">+</button>' +
          '</div>' +
          '<div class="cart-row-total">' + formatRupiah(line.price * line.qty) + '</div>' +
          '</div>';
      }).join('')
    : '<div class="cart-empty">Ketuk barang untuk menambah.</div>';

  list.scrollTop = uiState.stickCart ? list.scrollHeight : previousScroll;
  uiState.stickCart = false;

  renderQuickCash(total);
  calcChange();
  var blocked = !getActiveShift() || lines.length === 0;
  byId('payOpenBtn').disabled = blocked;
  byId('checkoutBtn').disabled = blocked;
}

function openPayment() {
  if (!getActiveShift()) {
    showToast('Buka shift terlebih dahulu.', true);
    return;
  }
  if (!syncCart().length) {
    showToast('Keranjang masih kosong.', true);
    return;
  }
  resetPaymentFields();
  selectPayment('CASH');
  renderCart();
  byId('paySheet').hidden = false;
  document.body.classList.add('sheet-open');
}

function closePaymentSheet() {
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
  byId('cashReceived').value = String(amount);
  calcChange();
}

function selectPayment(method) {
  uiState.payment = method;
  document.querySelectorAll('.pay-btn').forEach(function (btn) {
    btn.classList.toggle('is-active', btn.getAttribute('data-method') === method);
  });
  byId('cashFields').hidden = method !== 'CASH';
  byId('qrFields').hidden = method !== 'QR';
  byId('debtFields').hidden = method !== 'HUTANG';
  byId('changeRow').hidden = method !== 'CASH';
  calcChange();
}

function calcChange() {
  var total = cartTotal(syncCart());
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
  byId('memberSearch').value = '';
  byId('debtorNote').value = '';
  uiState.debtMemberId = '';
  renderMemberPicker();
}

function checkout() {
  var shift = getActiveShift();
  if (!shift) {
    showToast('Buka shift terlebih dahulu.', true);
    return;
  }
  var lines = syncCart();
  if (!lines.length) {
    showToast('Keranjang masih kosong.', true);
    return;
  }

  var data = getData();
  var total = cartTotal(lines);
  var method = uiState.payment;
  var trx = {
    id: generateId('TRX'),
    shiftId: shift.id,
    timestamp: toLocalISO(),
    paymentMethod: method,
    totalAmount: total,
    items: lines.map(function (line) {
      var entry = { type: line.type, refId: line.refId, name: line.name, price: line.price, qty: line.qty };
      if (line.type === 'CONSIGNMENT' && typeof line.cost === 'number') entry.cost = line.cost;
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
    var member = findMember(uiState.debtMemberId);
    if (!member) {
      showToast('Pilih member untuk transaksi hutang.', true);
      byId('memberSearch').focus();
      return;
    }
    if (member.status !== 'ACTIVE') {
      showToast('Member ini tidak aktif.', true);
      return;
    }
    var limit = debtLimitValue();
    var owed = memberOutstanding(member.id);
    if (limit && owed + total > limit) {
      showToast('Melebihi batas hutang. Sisa batas ' + formatRupiah(Math.max(limit - owed, 0)) + '.', true);
      return;
    }
    trx.memberId = member.id;
    trx.memberCode = memberCode(member);
    trx.debtorName = member.name;
    trx.debtorNote = byId('debtorNote').value.trim();
    trx.debtStatus = 'BELUM_LUNAS';
    trx.paidAt = null;
  }

  lines.forEach(function (line) {
    if (line.type === 'COOP') {
      var product = data.cooperativeProducts.find(function (p) { return p.id === line.refId; });
      product.stock -= line.qty;
    } else {
      var item = data.consignmentItems.find(function (c) { return c.id === line.refId; });
      item.soldQty += line.qty;
      if (item.status === 'CARRIED_OVER') item.carriedOverQty = consignRemaining(item);
    }
  });

  data.transactions.push(trx);
  commit();
  uiState.cart = [];
  resetPaymentFields();
  closePaymentSheet();
  renderAll();
  showToast(method === 'CASH' && trx.changeAmount > 0
    ? trx.id + ' selesai. Kembalian ' + formatRupiah(trx.changeAmount)
    : trx.id + ' selesai.');
}

function updateConsignProfit() {
  var profit = toAmount(byId('consignPrice').value) - toAmount(byId('consignCost').value);
  var node = byId('consignProfit');
  node.textContent = formatRupiah(profit);
  node.classList.toggle('is-positive', profit > 0);
  node.classList.toggle('is-negative', profit < 0);
}

function saveConsignment(event) {
  event.preventDefault();
  var depositor = byId('depositorName').value.trim();
  var itemName = byId('consignItemName').value.trim();
  var price = toAmount(byId('consignPrice').value);
  var cost = toAmount(byId('consignCost').value);
  var qty = toAmount(byId('consignQty').value);
  if (!depositor || !itemName || qty < 1) {
    showToast('Lengkapi nama penitip, barang, dan jumlah.', true);
    return;
  }
  if (cost > price) {
    showToast('Harga setor tidak boleh lebih besar dari harga jual.', true);
    byId('consignCost').focus();
    return;
  }
  var data = getData();
  var created = {
    id: generateId('TTP'),
    depositorName: depositor,
    itemName: itemName,
    price: price,
    costPrice: cost,
    initialQty: qty,
    soldQty: 0,
    returnedQty: 0,
    carriedOverQty: 0,
    status: 'ACTIVE',
    createdAt: toLocalISO()
  };
  if (uiState.photos.consign) created.photo = uiState.photos.consign;
  data.consignmentItems.push(created);
  commit();
  byId('consignForm').reset();
  resetPhotoField('consign');
  updateConsignProfit();
  renderAll();
  showToast('Titipan ' + itemName + ' dari ' + depositor + ' disimpan.');
}

function consignStatusBadge(item) {
  if (item.status === 'RETURNED') return '<span class="badge badge-muted">Diambil sisanya</span>';
  if (consignRemaining(item) === 0) return '<span class="badge badge-success">Habis terjual</span>';
  if (item.status === 'CARRIED_OVER') return '<span class="badge badge-warning">Ditinggal / lanjut</span>';
  return '<span class="badge badge-consign">Aktif</span>';
}

function consignUnitProfit(item) {
  return typeof item.costPrice === 'number' ? item.price - item.costPrice : null;
}

function renderConsignments() {
  var data = getData();
  var filter = byId('consignFilter').value;
  var rows = data.consignmentItems.slice().reverse().filter(function (item) {
    var active = isConsignSellable(item);
    if (filter === 'ACTIVE') return active;
    if (filter === 'DONE') return !active;
    return true;
  });

  byId('consignTableBody').innerHTML = rows.length
    ? rows.map(function (item) {
        var remaining = consignRemaining(item);
        var unitProfit = consignUnitProfit(item);
        var actions = isConsignSellable(item)
          ? '<div class="row-actions">' +
            '<button type="button" class="btn btn-small btn-ghost" onclick="takeRemaining(\'' + safeId(item.id) + '\')">Ambil Sisa</button>' +
            '<button type="button" class="btn btn-small btn-ghost" onclick="carryOver(\'' + safeId(item.id) + '\')">Tinggal</button>' +
            '</div>'
          : '-';
        return '<tr>' +
          '<td>' + escapeHtml(item.depositorName) + '</td>' +
          '<td><div class="name-cell">' + thumbHtml(item.photo) + '<span>' + escapeHtml(item.itemName) + '</span></div></td>' +
          '<td class="num">' + formatRupiah(item.price) + '</td>' +
          '<td class="num">' + (unitProfit === null ? '-' : formatRupiah(item.costPrice)) + '</td>' +
          '<td class="num">' + (unitProfit === null ? '-' : formatRupiah(unitProfit)) + '</td>' +
          '<td class="num">' + item.initialQty + '</td>' +
          '<td class="num">' + item.soldQty + '</td>' +
          '<td class="num">' + remaining + '</td>' +
          '<td>' + consignStatusBadge(item) + '</td>' +
          '<td>' + actions + '</td>' +
          '</tr>';
      }).join('')
    : '<tr><td colspan="10" class="empty">Belum ada data titipan.</td></tr>';

  var grouped = {};
  data.consignmentItems.forEach(function (item) {
    var key = item.depositorName;
    if (!grouped[key]) grouped[key] = { initial: 0, sold: 0, value: 0, payable: 0, profit: 0, returned: 0, carried: 0 };
    var group = grouped[key];
    group.initial += item.initialQty;
    group.sold += item.soldQty;
    group.value += item.soldQty * item.price;
    if (typeof item.costPrice === 'number') {
      group.payable += item.soldQty * item.costPrice;
      group.profit += item.soldQty * (item.price - item.costPrice);
    }
    group.returned += item.returnedQty;
    if (item.status === 'CARRIED_OVER') group.carried += consignRemaining(item);
  });

  var names = Object.keys(grouped).sort();
  byId('consignSummaryBody').innerHTML = names.length
    ? names.map(function (name) {
        var g = grouped[name];
        return '<tr><td>' + escapeHtml(name) + '</td>' +
          '<td class="num">' + g.initial + '</td>' +
          '<td class="num">' + g.sold + '</td>' +
          '<td class="num">' + formatRupiah(g.value) + '</td>' +
          '<td class="num">' + formatRupiah(g.payable) + '</td>' +
          '<td class="num">' + formatRupiah(g.profit) + '</td>' +
          '<td class="num">' + g.returned + '</td>' +
          '<td class="num">' + g.carried + '</td></tr>';
      }).join('')
    : '<tr><td colspan="8" class="empty">Belum ada rekap.</td></tr>';
}

function findConsignment(id) {
  return getData().consignmentItems.find(function (item) {
    return item.id === id;
  }) || null;
}

function takeRemaining(id) {
  var item = findConsignment(id);
  if (!item) return;
  var remaining = consignRemaining(item);
  if (remaining < 1) return;
  openModal({
    title: 'Ambil sisa titipan',
    message: item.depositorName + ' - ' + item.itemName + '\nSisa tersedia: ' + remaining +
      '. Berapa unit yang diambil kembali? Sisanya tetap dijual di sesi berikutnya.',
    confirmLabel: 'Simpan',
    input: { min: 0, max: remaining, value: remaining }
  }).then(function (taken) {
    if (taken === null) return;
    var current = findConsignment(id);
    if (!current) return;
    var left = consignRemaining(current);
    var qty = Math.min(taken, left);
    current.returnedQty += qty;
    var rest = left - qty;
    if (rest === 0) {
      current.status = 'RETURNED';
      current.carriedOverQty = 0;
    } else {
      current.status = 'CARRIED_OVER';
      current.carriedOverQty = rest;
    }
    commit();
    renderAll();
    showToast(rest === 0 ? 'Sisa titipan diambil penitip.' : qty + ' unit diambil, ' + rest + ' unit ditinggal.');
  });
}

function carryOver(id) {
  var item = findConsignment(id);
  if (!item) return;
  var remaining = consignRemaining(item);
  if (remaining < 1) return;
  confirmAction('Tinggalkan sisa titipan', item.depositorName + ' - ' + item.itemName + '\n' + remaining + ' unit tetap dijual di sesi berikutnya.', 'Tinggalkan').then(function (ok) {
    if (!ok) return;
    var current = findConsignment(id);
    if (!current) return;
    current.status = 'CARRIED_OVER';
    current.carriedOverQty = consignRemaining(current);
    commit();
    renderAll();
    showToast('Sisa titipan ditinggal untuk sesi berikutnya.');
  });
}

function renderProducts() {
  var products = getData().cooperativeProducts;
  byId('productBody').innerHTML = products.length
    ? products.map(function (product) {
        var low = isLowStock(product);
        var id = safeId(product.id);
        var photo = safePhoto(product.photo);
        var thumb = photo
          ? '<img class="stock-thumb" alt="" src="' + photo + '">'
          : '<span class="stock-thumb" aria-hidden="true">' + escapeHtml(product.name.trim().charAt(0).toUpperCase()) + '</span>';
        return '<article class="stock-card' + (low ? ' is-low' : '') + '">' +
          '<div class="stock-main">' + thumb +
          '<div class="stock-info"><span class="stock-name">' + escapeHtml(product.name) + '</span>' +
          '<span class="stock-meta"><span class="badge badge-muted">' + CATEGORY_LABELS[productCategory(product)] + '</span>' +
          (low ? '<span class="badge badge-warning">Menipis</span>' : '') + '</span>' +
          '<span class="stock-meta"><span class="stock-price">' + formatRupiah(product.price) + '</span><span>Min ' + product.minStock + '</span></span></div>' +
          '<div class="stock-qty"><strong>' + product.stock + '</strong><span>Stok</span></div></div>' +
          '<div class="stock-actions">' +
          '<button type="button" class="btn btn-small btn-primary" onclick="restockProduct(\'' + id + '\')">+ Restock</button>' +
          '<button type="button" class="btn btn-small ' + (product.quick ? 'btn-primary' : 'btn-ghost') + '" onclick="toggleQuick(\'' + id + '\')">' + (product.quick ? '★ Cepat' : '☆ Cepat') + '</button>' +
          '<button type="button" class="btn btn-small btn-ghost" onclick="editProduct(\'' + id + '\')">Ubah</button>' +
          '<button type="button" class="btn btn-small btn-ghost" onclick="deleteProduct(\'' + id + '\')">Hapus</button>' +
          '</div></article>';
      }).join('')
    : '<div class="empty">Belum ada produk koperasi.</div>';
}

function toggleQuick(id) {
  var product = getData().cooperativeProducts.find(function (p) { return p.id === id; });
  if (!product) return;
  product.quick = !product.quick;
  commit();
  renderAll();
  showToast(product.quick ? product.name + ' masuk menu cepat.' : product.name + ' keluar dari menu cepat.');
}

function resetProductForm() {
  byId('productForm').reset();
  byId('productId').value = '';
  byId('productFormTitle').textContent = 'Tambah Produk Koperasi';
  byId('productSubmitBtn').textContent = 'Simpan Produk';
  byId('productCancelBtn').hidden = true;
  resetPhotoField('product');
}

function cancelEditProduct() {
  resetProductForm();
}

function saveProduct(event) {
  event.preventDefault();
  var name = byId('productName').value.trim();
  if (!name) {
    showToast('Nama produk wajib diisi.', true);
    return;
  }
  var data = getData();
  var editingId = byId('productId').value;
  var fields = {
    name: name,
    category: byId('productCategory').value,
    price: toAmount(byId('productPrice').value),
    stock: toAmount(byId('productStock').value),
    minStock: toAmount(byId('productMinStock').value)
  };

  var photo = uiState.photos.product;
  if (editingId) {
    var existing = data.cooperativeProducts.find(function (p) { return p.id === editingId; });
    if (existing) {
      Object.assign(existing, fields);
      if (photo === '') delete existing.photo;
      else if (photo) existing.photo = photo;
    }
  } else {
    var created = Object.assign({ id: generateId('PRD') }, fields);
    if (photo) created.photo = photo;
    data.cooperativeProducts.push(created);
  }

  commit();
  resetProductForm();
  renderAll();
  showToast(editingId ? 'Produk diperbarui.' : 'Produk ditambahkan.');
}

function editProduct(id) {
  var product = getData().cooperativeProducts.find(function (p) { return p.id === id; });
  if (!product) return;
  byId('productId').value = product.id;
  byId('productName').value = product.name;
  byId('productCategory').value = productCategory(product);
  byId('productPrice').value = product.price;
  byId('productStock').value = product.stock;
  byId('productMinStock').value = product.minStock;
  uiState.photos.product = undefined;
  showPhotoPreview('product', safePhoto(product.photo));
  byId('productFormTitle').textContent = 'Ubah Produk Koperasi';
  byId('productSubmitBtn').textContent = 'Simpan Perubahan';
  byId('productCancelBtn').hidden = false;
  byId('productForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function restockProduct(id) {
  var product = getData().cooperativeProducts.find(function (p) { return p.id === id; });
  if (!product) return;
  openModal({
    title: 'Tambah stok masuk',
    message: product.name + '\nStok saat ini: ' + product.stock,
    confirmLabel: 'Tambah',
    input: { min: 1, max: MAX_QTY, value: '' }
  }).then(function (qty) {
    if (qty === null) return;
    var current = getData().cooperativeProducts.find(function (p) { return p.id === id; });
    if (!current) return;
    current.stock += qty;
    commit();
    renderAll();
    showToast('Stok ' + current.name + ' menjadi ' + current.stock + '.');
  });
}

function deleteProduct(id) {
  var product = getData().cooperativeProducts.find(function (p) { return p.id === id; });
  if (!product) return;
  confirmAction('Hapus produk', 'Hapus ' + product.name + ' dari daftar? Riwayat transaksi tidak ikut terhapus.', 'Hapus', true).then(function (ok) {
    if (!ok) return;
    var data = getData();
    data.cooperativeProducts = data.cooperativeProducts.filter(function (p) { return p.id !== id; });
    commit();
    if (byId('productId').value === id) resetProductForm();
    renderAll();
    showToast('Produk dihapus.');
  });
}

function summaryLine(label, value, isTotal) {
  return '<div class="summary-line' + (isTotal ? ' is-total' : '') + '"><span>' + escapeHtml(label) + '</span><span>' + escapeHtml(value) + '</span></div>';
}

function infoCard(label, value) {
  return '<div class="info-card"><span>' + escapeHtml(label) + '</span><strong>' + escapeHtml(value) + '</strong></div>';
}

function openShift(event) {
  event.preventDefault();
  if (getActiveShift()) {
    showToast('Masih ada shift yang aktif.', true);
    return;
  }
  var cashier = byId('openCashier').value.trim();
  if (!cashier) {
    showToast('Nama kasir wajib diisi.', true);
    return;
  }
  var number = parseInt(byId('openShiftNumber').value, 10);
  var data = getData();
  var baseId = generateShiftId(number);
  var id = baseId;
  var suffix = 2;
  while (data.shifts.some(function (s) { return s.id === id; })) {
    id = baseId + '-' + suffix;
    suffix += 1;
  }
  data.shifts.push({
    id: id,
    shiftNumber: number,
    cashierName: cashier,
    openedAt: toLocalISO(),
    openingCash: toAmount(byId('openingCash').value),
    closedAt: null,
    physicalCash: null,
    status: 'OPEN'
  });
  commit();
  byId('openingCash').value = '';
  renderAll();
  showToast('Shift ' + number + ' dibuka oleh ' + cashier + '.');
}

function renderShiftPanel() {
  var shift = getActiveShift();
  byId('openShiftPanel').hidden = !!shift;
  byId('activeShiftPanel').hidden = !shift;
  if (!shift) return;

  var totals = shiftTotals(shift.id);
  byId('activeShiftInfo').innerHTML =
    infoCard('Kasir', shift.cashierName) +
    infoCard('Shift', 'Shift ' + shift.shiftNumber) +
    infoCard('Dibuka', formatDateTime(shift.openedAt)) +
    infoCard('Modal awal', formatRupiah(shift.openingCash));

  byId('closeSummary').innerHTML =
    summaryLine('Transaksi', String(totals.count)) +
    summaryLine('Cash', formatRupiah(totals.cash)) +
    summaryLine('Transfer / QR', formatRupiah(totals.qr)) +
    summaryLine('Hutang', formatRupiah(totals.hutang)) +
    summaryLine('Total omzet', formatRupiah(totals.total), true) +
    summaryLine('Uang tunai seharusnya (modal + cash)', formatRupiah(expectedCash(shift, totals)), true);

  updateCloseDiff();
}

function updateCloseDiff() {
  var shift = getActiveShift();
  var node = byId('cashDiff');
  var raw = byId('physicalCash').value;
  node.classList.remove('is-positive', 'is-negative');
  if (!shift || raw === '') {
    node.textContent = formatRupiah(0);
    return;
  }
  var diff = toAmount(raw) - expectedCash(shift, shiftTotals(shift.id));
  node.textContent = signedRupiah(diff);
  if (diff > 0) node.classList.add('is-positive');
  if (diff < 0) node.classList.add('is-negative');
}

function closeShift() {
  var shift = getActiveShift();
  if (!shift) return;
  var raw = byId('physicalCash').value;
  if (raw === '') {
    showToast('Isi uang tunai fisik di laci terlebih dahulu.', true);
    byId('physicalCash').focus();
    return;
  }
  var physical = toAmount(raw);
  var totals = shiftTotals(shift.id);
  var expected = expectedCash(shift, totals);
  var diff = physical - expected;

  confirmAction(
    'Tutup Shift ' + shift.shiftNumber,
    'Uang seharusnya: ' + formatRupiah(expected) + '\nUang fisik: ' + formatRupiah(physical) + '\nSelisih: ' + signedRupiah(diff) +
      '\n\nShift tidak bisa dibuka lagi setelah ditutup.',
    'Tutup Shift',
    true
  ).then(function (ok) {
    if (!ok) return;
    var current = getActiveShift();
    if (!current) return;
    current.status = 'CLOSED';
    current.closedAt = toLocalISO();
    current.physicalCash = physical;
    current.expectedCash = expected;
    current.cashDiff = diff;
    current.totals = shiftTotals(current.id);
    commit();
    byId('physicalCash').value = '';
    renderAll();
    openModal({
      title: 'Shift ditutup',
      message: 'Total omzet: ' + formatRupiah(current.totals.total) + '\nSelisih kas: ' + signedRupiah(diff),
      confirmLabel: 'Selesai',
      showCancel: false
    });
  });
}

function shiftsForReportDate() {
  var date = byId('reportDate').value;
  return getData().shifts.filter(function (shift) {
    return shift.openedAt.slice(0, 10) === date;
  }).sort(function (a, b) {
    return a.openedAt < b.openedAt ? -1 : 1;
  });
}

function renderReports() {
  var shifts = shiftsForReportDate();
  var sum = { cash: 0, qr: 0, hutang: 0, coop: 0, consignment: 0, consignPayable: 0, consignProfit: 0, total: 0, count: 0 };
  var diffTotal = 0;
  var hasClosed = false;

  var rows = shifts.map(function (shift) {
    var t = shiftTotals(shift.id);
    Object.keys(sum).forEach(function (key) { sum[key] += t[key]; });
    if (shift.status === 'CLOSED') {
      diffTotal += shift.cashDiff || 0;
      hasClosed = true;
    }
    return '<tr>' +
      '<td>Shift ' + shift.shiftNumber + (shift.status === 'OPEN' ? ' <span class="badge badge-success">Aktif</span>' : '') + '</td>' +
      '<td>' + escapeHtml(shift.cashierName) + '</td>' +
      '<td class="num">' + formatRupiah(t.cash) + '</td>' +
      '<td class="num">' + formatRupiah(t.qr) + '</td>' +
      '<td class="num">' + formatRupiah(t.hutang) + '</td>' +
      '<td class="num">' + formatRupiah(t.coop) + '</td>' +
      '<td class="num">' + formatRupiah(t.consignment) + '</td>' +
      '<td class="num">' + formatRupiah(t.total) + '</td>' +
      '</tr>';
  });

  byId('shiftReportBody').innerHTML = rows.length
    ? rows.join('')
    : '<tr><td colspan="8" class="empty">Tidak ada shift pada tanggal ini.</td></tr>';

  byId('dailySummary').innerHTML =
    infoCard('Total penjualan', formatRupiah(sum.total)) +
    infoCard('Cash', formatRupiah(sum.cash)) +
    infoCard('Transfer / QR', formatRupiah(sum.qr)) +
    infoCard('Hutang', formatRupiah(sum.hutang)) +
    infoCard('Omzet koperasi', formatRupiah(sum.coop)) +
    infoCard('Omzet titipan', formatRupiah(sum.consignment)) +
    infoCard('Untung titipan', formatRupiah(sum.consignProfit)) +
    infoCard('Hak penitip', formatRupiah(sum.consignPayable)) +
    infoCard('Jumlah transaksi', String(sum.count)) +
    infoCard('Selisih kas', hasClosed ? signedRupiah(diffTotal) : '-');
}

function exportSalesCSV() {
  var date = byId('reportDate').value;
  var shiftIds = shiftsForReportDate().map(function (s) { return s.id; });
  var rows = [];
  getData().transactions.forEach(function (trx) {
    if (shiftIds.indexOf(trx.shiftId) === -1) return;
    var shift = findShift(trx.shiftId);
    trx.items.forEach(function (line) {
      rows.push([
        formatDateTime(trx.timestamp),
        trx.id,
        shift ? 'Shift ' + shift.shiftNumber : '',
        shift ? shift.cashierName : '',
        trx.paymentMethod,
        line.type === 'COOP' ? 'Koperasi' : 'Titipan',
        line.name,
        line.price,
        line.qty,
        line.price * line.qty,
        trx.debtorName || ''
      ]);
    });
  });
  if (!rows.length) {
    showToast('Tidak ada transaksi pada tanggal ini.', true);
    return;
  }
  exportCSV(
    'mahoni-penjualan-' + date + '.csv',
    ['Waktu', 'ID Transaksi', 'Shift', 'Kasir', 'Metode Bayar', 'Jenis', 'Barang', 'Harga', 'Qty', 'Subtotal', 'Pembeli'],
    rows
  );
}

function debtTransactions() {
  return getData().transactions.filter(function (trx) {
    return trx.paymentMethod === 'HUTANG';
  }).sort(function (a, b) {
    return a.timestamp < b.timestamp ? 1 : -1;
  });
}

function shiftLabelOf(shiftId) {
  var shift = findShift(shiftId);
  return shift ? 'Shift ' + shift.shiftNumber : '-';
}

function markDebtPaid(id) {
  var trx = getData().transactions.find(function (t) { return t.id === id; });
  if (!trx) return;
  confirmAction('Tandai lunas', trx.debtorName + ' - ' + formatRupiah(trx.totalAmount) + '\nTransaksi ' + trx.id + ' ditandai lunas.', 'Tandai Lunas').then(function (ok) {
    if (!ok) return;
    var current = getData().transactions.find(function (t) { return t.id === id; });
    if (!current) return;
    current.debtStatus = 'LUNAS';
    current.paidAt = toLocalISO();
    commit();
    renderAll();
    showToast('Hutang ' + current.debtorName + ' lunas.');
  });
}

function exportConsignmentCSV() {
  var rows = getData().consignmentItems.map(function (item) {
    var known = typeof item.costPrice === 'number';
    return [
      item.depositorName,
      item.itemName,
      item.price,
      known ? item.costPrice : '',
      known ? item.price - item.costPrice : '',
      item.initialQty,
      item.soldQty,
      item.soldQty * item.price,
      known ? item.soldQty * item.costPrice : '',
      known ? item.soldQty * (item.price - item.costPrice) : '',
      item.returnedQty,
      item.status === 'CARRIED_OVER' ? consignRemaining(item) : 0,
      consignRemaining(item),
      item.status
    ];
  });
  if (!rows.length) {
    showToast('Belum ada data titipan.', true);
    return;
  }
  exportCSV(
    'mahoni-titipan-' + todayDate() + '.csv',
    ['Penitip', 'Barang', 'Harga Jual', 'Harga Setor', 'Untung/Unit', 'Jumlah Awal', 'Terjual', 'Nilai Terjual', 'Hak Penitip', 'Untung Koperasi', 'Diambil', 'Ditinggal', 'Sisa', 'Status'],
    rows
  );
}

function importBackup(event) {
  var input = event.target;
  var file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  confirmAction('Pulihkan backup', 'Semua data saat ini akan diganti dengan isi file ' + file.name + '.', 'Pulihkan', true).then(function (ok) {
    if (!ok) return;
    importBackupFile(file).then(function () {
      uiState.cart = [];
      salesCache.key = '';
      resetProductForm();
      renderAll();
      showToast('Backup berhasil dipulihkan.');
    }).catch(function (err) {
      showToast(err.message, true);
    });
  });
}

function confirmResetData() {
  confirmAction('Hapus semua data', 'Seluruh shift, produk, titipan, dan transaksi akan dihapus permanen. Unduh backup lebih dulu bila perlu.', 'Hapus Semua', true).then(function (ok) {
    if (!ok) return;
    resetAllData();
    uiState.cart = [];
    salesCache.key = '';
    resetProductForm();
    renderAll();
    showToast('Semua data dihapus.');
  });
}

function renderAll() {
  renderShiftState();
  renderLowStock();
  renderCatalog();
  renderCart();
  renderConsignments();
  renderProducts();
  renderShiftPanel();
  renderMembers();
  renderMemberPicker();
  renderReports();
  renderDebts();
}

function isStandalone() {
  if (window.navigator.standalone === true) return true;
  if (!window.matchMedia) return false;
  return ['standalone', 'fullscreen', 'minimal-ui'].some(function (mode) {
    return window.matchMedia('(display-mode: ' + mode + ')').matches;
  });
}

function isIosDevice() {
  var ua = window.navigator.userAgent || '';
  return /iPhone|iPad|iPod/.test(ua) || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
}

function updateInstallButton() {
  var button = byId('installBtn');
  if (!button) return;
  button.hidden = isStandalone() || uiState.installed;
}

function installApp() {
  var promptEvent = uiState.installPrompt;
  if (promptEvent) {
    uiState.installPrompt = null;
    promptEvent.prompt();
    promptEvent.userChoice.then(function (choice) {
      if (choice && choice.outcome === 'accepted') showToast('Kasir Mahoni Space sedang dipasang.');
    });
    return;
  }
  openModal({
    title: 'Pasang Kasir Mahoni Space',
    message: isIosDevice()
      ? 'Ketuk tombol Bagikan di Safari (kotak dengan panah ke atas), lalu pilih "Tambah ke Layar Utama".'
      : 'Buka menu browser (titik tiga), lalu pilih "Instal aplikasi" atau "Tambahkan ke layar utama".',
    confirmLabel: 'Mengerti',
    showCancel: false
  });
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  var host = window.location.hostname;
  var secure = window.location.protocol === 'https:' || host === 'localhost' || host === '127.0.0.1';
  if (!secure) return;
  var register = function () {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register);
}

window.addEventListener('beforeinstallprompt', function (event) {
  event.preventDefault();
  uiState.installPrompt = event;
  updateInstallButton();
});

window.addEventListener('appinstalled', function () {
  uiState.installPrompt = null;
  uiState.installed = true;
  updateInstallButton();
  showToast('Kasir Mahoni Space berhasil dipasang.');
});

if (window.matchMedia) {
  var standaloneQuery = window.matchMedia('(display-mode: standalone)');
  if (standaloneQuery.addEventListener) standaloneQuery.addEventListener('change', updateInstallButton);
  else if (standaloneQuery.addListener) standaloneQuery.addListener(updateInstallButton);
}

function showAuth(mode, message) {
  byId('authRoot').hidden = mode === 'hidden';
  byId('authLoading').hidden = mode !== 'loading';
  byId('loginForm').hidden = mode !== 'login';
  byId('authRetry').hidden = mode !== 'error';
  byId('authMessage').textContent = message || '';
  if (mode === 'login') byId('loginEmail').focus();
}

function renderSyncState(state) {
  var node = byId('syncState');
  node.className = 'sync-state is-' + state;
  node.textContent = state === 'online' ? 'Tersinkron' : state === 'offline' ? 'Offline' : state === 'error' ? 'Gagal sinkron' : 'Menyambung';
}

function authErrorText(err) {
  var code = err && err.code;
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found' || code === 'auth/invalid-email') {
    return 'Email atau kata sandi salah.';
  }
  if (code === 'auth/too-many-requests') return 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.';
  if (code === 'auth/network-request-failed') return 'Tidak ada koneksi internet.';
  if (code === 'auth/user-disabled') return 'Akun ini dinonaktifkan.';
  return 'Gagal masuk. Coba lagi.';
}

function submitLogin(event) {
  event.preventDefault();
  var button = byId('loginBtn');
  button.disabled = true;
  byId('authMessage').textContent = '';
  cloud.signIn(byId('loginEmail').value.trim(), byId('loginPassword').value).then(function () {
    byId('loginPassword').value = '';
    showAuth('loading');
  }).catch(function (err) {
    byId('authMessage').textContent = authErrorText(err);
  }).then(function () {
    button.disabled = false;
  });
}

function logout() {
  confirmAction('Keluar akun', 'Anda harus masuk lagi untuk memakai kasir di perangkat ini.', 'Keluar').then(function (ok) {
    if (ok) cloud.signOut();
  });
}

function offerLegacyUpload(cloudEmpty) {
  if (!cloudEmpty) return;
  var legacy = readLegacyData();
  if (!hasLegacyContent(legacy)) return;
  confirmAction(
    'Data lama ditemukan',
    'Perangkat ini menyimpan ' + legacy.cooperativeProducts.length + ' produk, ' + legacy.consignmentItems.length + ' titipan, ' +
      legacy.shifts.length + ' shift, dan ' + legacy.transactions.length + ' transaksi dari versi sebelumnya. Unggah ke server agar bisa dipakai di semua HP?',
    'Unggah'
  ).then(function (ok) {
    if (!ok) return;
    saveData(legacy);
    renderAll();
    showToast('Data lama berhasil diunggah.');
  });
}

function startCloud() {
  showAuth('loading');
  renderSyncState('connecting');
  var started = cloud.start(FIREBASE_CONFIG, {
    onSignedIn: function (user) {
      byId('accountEmail').textContent = user.email || '-';
      showAuth('loading');
    },
    onSignedOut: function () {
      uiState.cart = [];
      closePaymentSheet();
      byId('accountEmail').textContent = '-';
      renderSyncState('connecting');
      renderAll();
      showAuth('login');
    },
    onReady: function (cloudEmpty) {
      salesCache.key = '';
      renderAll();
      showAuth('hidden');
      offerLegacyUpload(cloudEmpty);
    },
    onChange: function () {
      if (cloud.isReady()) renderAll();
    },
    onStatus: renderSyncState,
    onError: function (err) {
      var denied = !!err && (err.code === 'PERMISSION_DENIED' || /permission_denied/i.test(String(err.message)));
      if (!cloud.isReady()) {
        showAuth('error', denied
          ? 'Akses database ditolak. Periksa aturan (Rules) Realtime Database.'
          : 'Gagal memuat data. Periksa koneksi internet.');
        return;
      }
      renderSyncState('error');
      showToast(denied ? 'Akses ditolak oleh database.' : 'Perubahan belum tersimpan ke server.', true);
    }
  });
  if (!started) showAuth('error', 'Layanan data tidak dapat dimuat. Periksa koneksi internet.');
}

const MEMBER_STATUS = { ACTIVE: 'Aktif', INACTIVE: 'Nonaktif', BLOCKED: 'Diblokir' };
const MEMBER_STATUS_BADGE = { ACTIVE: 'badge-success', INACTIVE: 'badge-muted', BLOCKED: 'badge-danger' };
const PERIOD_LABELS = {
  ALL: 'Semua periode',
  THIS_WEEK: 'Minggu ini',
  LAST_WEEK: 'Minggu lalu',
  THIS_MONTH: 'Bulan ini',
  LAST_MONTH: 'Bulan lalu'
};

function findMember(id) {
  return getData().members.find(function (member) {
    return member.id === id;
  }) || null;
}

function memberCode(member) {
  return 'MBR-' + pad(member.memberNo || 0, 4);
}

function nextMemberNo() {
  return getData().members.reduce(function (max, member) {
    return Math.max(max, member.memberNo || 0);
  }, 0) + 1;
}

function maskNik(nik) {
  var text = String(nik || '');
  return text.length > 4 ? new Array(text.length - 3).join('*') + text.slice(-4) : text;
}

function memberInitial(member) {
  return escapeHtml(String(member.name || '?').trim().charAt(0).toUpperCase());
}

function memberThumb(member) {
  var photo = safePhoto(member.photo);
  return photo
    ? '<img class="stock-thumb" alt="" src="' + photo + '">'
    : '<span class="stock-thumb" aria-hidden="true">' + memberInitial(member) + '</span>';
}

function memberMatches(member, query) {
  return [member.name, memberCode(member), member.nik, member.foundation, member.department].some(function (field) {
    return String(field || '').toLowerCase().indexOf(query) !== -1;
  });
}

function debtLimitValue() {
  var setting = getData().settings.find(function (item) {
    return item.id === 'main';
  });
  return setting && setting.debtLimit > 0 ? setting.debtLimit : 0;
}

function memberOutstanding(memberId) {
  return getData().transactions.reduce(function (sum, trx) {
    return trx.paymentMethod === 'HUTANG' && trx.memberId === memberId && trx.debtStatus !== 'LUNAS'
      ? sum + trx.totalAmount
      : sum;
  }, 0);
}

function saveDebtLimit() {
  var value = toAmount(byId('debtLimitInput').value);
  var data = getData();
  var setting = data.settings.find(function (item) {
    return item.id === 'main';
  });
  if (setting) setting.debtLimit = value;
  else data.settings.push({ id: 'main', debtLimit: value });
  commit();
  renderAll();
  showToast(value ? 'Batas hutang ' + formatRupiah(value) + ' per member disimpan.' : 'Batas hutang dimatikan.');
}

function resetMemberForm() {
  byId('memberForm').reset();
  byId('memberId').value = '';
  byId('memberFormTitle').textContent = 'Daftar Member Baru';
  byId('memberSubmitBtn').textContent = 'Simpan Member';
  byId('memberCancelBtn').hidden = true;
  resetPhotoField('member');
}

function saveMember(event) {
  event.preventDefault();
  var name = byId('memberName').value.trim();
  var nik = byId('memberNik').value.replace(/\D/g, '');
  var foundation = byId('memberFoundation').value.trim();
  if (!name) {
    showToast('Nama member wajib diisi.', true);
    return;
  }
  if (nik.length !== 16) {
    showToast('NIK harus 16 digit angka.', true);
    byId('memberNik').focus();
    return;
  }
  if (!foundation) {
    showToast('Yayasan wajib diisi.', true);
    return;
  }

  var data = getData();
  var editingId = byId('memberId').value;
  var duplicate = data.members.find(function (member) {
    return member.nik === nik && member.id !== editingId;
  });
  if (duplicate) {
    showToast('NIK sudah terdaftar atas nama ' + duplicate.name + '.', true);
    return;
  }

  var fields = {
    name: name,
    nik: nik,
    foundation: foundation,
    department: byId('memberDept').value.trim(),
    phone: byId('memberPhone').value.trim(),
    status: byId('memberStatus').value,
    note: byId('memberNote').value.trim()
  };
  var photo = uiState.photos.member;

  if (editingId) {
    var existing = findMember(editingId);
    if (existing) {
      Object.assign(existing, fields);
      if (photo === '') delete existing.photo;
      else if (photo) existing.photo = photo;
    }
  } else {
    var created = Object.assign({ id: generateId('MBR'), memberNo: nextMemberNo(), joinedAt: toLocalISO() }, fields);
    if (photo) created.photo = photo;
    data.members.push(created);
  }

  commit();
  resetMemberForm();
  renderAll();
  showToast(editingId ? 'Data member diperbarui.' : 'Member terdaftar.');
}

function editMember(id) {
  var member = findMember(id);
  if (!member) return;
  byId('memberId').value = member.id;
  byId('memberName').value = member.name;
  byId('memberNik').value = member.nik;
  byId('memberFoundation').value = member.foundation;
  byId('memberDept').value = member.department || '';
  byId('memberPhone').value = member.phone || '';
  byId('memberStatus').value = member.status;
  byId('memberNote').value = member.note || '';
  uiState.photos.member = undefined;
  showPhotoPreview('member', safePhoto(member.photo));
  byId('memberFormTitle').textContent = 'Ubah Data Member';
  byId('memberSubmitBtn').textContent = 'Simpan Perubahan';
  byId('memberCancelBtn').hidden = false;
  byId('memberForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function deleteMember(id) {
  var member = findMember(id);
  if (!member) return;
  var used = getData().transactions.some(function (trx) {
    return trx.memberId === id;
  });
  if (used) {
    showToast('Member punya riwayat hutang. Ubah statusnya menjadi Nonaktif.', true);
    return;
  }
  confirmAction('Hapus member', 'Hapus ' + member.name + ' dari daftar member?', 'Hapus', true).then(function (ok) {
    if (!ok) return;
    var data = getData();
    data.members = data.members.filter(function (item) {
      return item.id !== id;
    });
    commit();
    if (byId('memberId').value === id) resetMemberForm();
    renderAll();
    showToast('Member dihapus.');
  });
}

function markMemberDebtsPaid(id) {
  var member = findMember(id);
  if (!member) return;
  var owed = memberOutstanding(id);
  if (!owed) {
    showToast('Tidak ada hutang yang belum lunas.', true);
    return;
  }
  confirmAction('Lunasi semua hutang', member.name + '\nTotal ' + formatRupiah(owed) + ' akan ditandai lunas.', 'Lunasi Semua').then(function (ok) {
    if (!ok) return;
    var now = toLocalISO();
    getData().transactions.forEach(function (trx) {
      if (trx.paymentMethod === 'HUTANG' && trx.memberId === id && trx.debtStatus !== 'LUNAS') {
        trx.debtStatus = 'LUNAS';
        trx.paidAt = now;
      }
    });
    commit();
    renderAll();
    showToast('Hutang ' + member.name + ' lunas.');
  });
}

function showMemberHistory(id) {
  switchTab('laporan');
  byId('debtMember').value = id;
  byId('debtFilter').value = 'ALL';
  byId('debtPeriod').value = 'ALL';
  renderDebts();
  byId('debtCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderMembers() {
  var limit = debtLimitValue();
  var limitInput = byId('debtLimitInput');
  if (document.activeElement !== limitInput) limitInput.value = limit || '';
  byId('debtLimitInfo').textContent = limit
    ? 'Batas aktif: ' + formatRupiah(limit) + ' per member.'
    : 'Batas belum diatur (tanpa batas).';

  var all = getData().members;
  var foundations = {};
  all.forEach(function (member) {
    if (member.foundation) foundations[member.foundation] = true;
  });
  byId('foundationList').innerHTML = Object.keys(foundations).sort().map(function (name) {
    return '<option value="' + escapeHtml(name) + '"></option>';
  }).join('');

  byId('memberCount').textContent = all.length + ' member';
  var query = byId('memberFilter').value.trim().toLowerCase();
  var members = all.filter(function (member) {
    return !query || memberMatches(member, query);
  }).sort(function (a, b) {
    return (a.memberNo || 0) - (b.memberNo || 0);
  });

  byId('memberList').innerHTML = members.length
    ? members.map(function (member) {
        var id = safeId(member.id);
        var owed = memberOutstanding(member.id);
        return '<article class="stock-card">' +
          '<div class="stock-main">' + memberThumb(member) +
          '<div class="stock-info"><span class="stock-name">' + escapeHtml(member.name) + '</span>' +
          '<span class="stock-meta"><span class="badge badge-muted">' + memberCode(member) + '</span>' +
          '<span class="badge ' + (MEMBER_STATUS_BADGE[member.status] || 'badge-muted') + '">' + (MEMBER_STATUS[member.status] || member.status) + '</span></span>' +
          '<span class="stock-meta">' + escapeHtml(member.foundation) + (member.department ? ' · ' + escapeHtml(member.department) : '') + '</span>' +
          '<span class="stock-meta">NIK ' + maskNik(member.nik) + '</span>' +
          '<span class="stock-meta member-debt' + (owed ? ' is-owed' : '') + '">Hutang berjalan: ' + formatRupiah(owed) + '</span></div></div>' +
          '<div class="stock-actions">' +
          '<button type="button" class="btn btn-small btn-primary" onclick="printMemberCard(\'' + id + '\')">Kartu</button>' +
          '<button type="button" class="btn btn-small btn-ghost" onclick="showMemberHistory(\'' + id + '\')">Riwayat</button>' +
          (owed ? '<button type="button" class="btn btn-small btn-ghost" onclick="markMemberDebtsPaid(\'' + id + '\')">Lunasi</button>' : '') +
          '<button type="button" class="btn btn-small btn-ghost" onclick="editMember(\'' + id + '\')">Ubah</button>' +
          '<button type="button" class="btn btn-small btn-ghost" onclick="deleteMember(\'' + id + '\')">Hapus</button>' +
          '</div></article>';
      }).join('')
    : '<div class="empty">' + (all.length ? 'Member tidak ditemukan.' : 'Belum ada member terdaftar.') + '</div>';
}

function renderMemberPicker() {
  var chosen = findMember(uiState.debtMemberId);
  var search = byId('memberSearch');
  var results = byId('memberResults');
  var box = byId('memberChosen');
  search.hidden = !!chosen;
  results.hidden = !!chosen;
  box.hidden = !chosen;

  if (chosen) {
    var limit = debtLimitValue();
    var owed = memberOutstanding(chosen.id);
    box.innerHTML = '<div class="stock-main">' + memberThumb(chosen) +
      '<div class="stock-info"><span class="stock-name">' + escapeHtml(chosen.name) + '</span>' +
      '<span class="stock-meta">' + memberCode(chosen) + ' · ' + escapeHtml(chosen.foundation) + '</span>' +
      '<span class="stock-meta member-debt' + (owed ? ' is-owed' : '') + '">Hutang berjalan ' + formatRupiah(owed) +
      (limit ? ' · Sisa batas ' + formatRupiah(Math.max(limit - owed, 0)) : ' · Tanpa batas') + '</span></div></div>' +
      '<button type="button" class="btn btn-ghost btn-small" onclick="clearMember()">Ganti Member</button>';
    return;
  }

  var query = search.value.trim().toLowerCase();
  if (!query) {
    results.innerHTML = '<p class="member-hint">Ketik nama, nomor member, atau NIK.</p>';
    return;
  }
  var found = getData().members.filter(function (member) {
    return memberMatches(member, query);
  }).slice(0, 6);
  results.innerHTML = found.length
    ? found.map(function (member) {
        var active = member.status === 'ACTIVE';
        return '<button type="button" class="member-option"' + (active ? '' : ' disabled') + ' onclick="selectMember(\'' + safeId(member.id) + '\')">' +
          memberThumb(member) +
          '<span class="member-option-text"><strong>' + escapeHtml(member.name) + '</strong>' +
          '<small>' + memberCode(member) + ' · ' + escapeHtml(member.foundation) + '</small></span>' +
          (active ? '' : '<span class="badge ' + (MEMBER_STATUS_BADGE[member.status] || 'badge-muted') + '">' + (MEMBER_STATUS[member.status] || '') + '</span>') +
          '</button>';
      }).join('')
    : '<p class="member-hint">Member tidak ditemukan.</p>';
}

function selectMember(id) {
  uiState.debtMemberId = id;
  byId('memberSearch').value = '';
  renderMemberPicker();
}

function clearMember() {
  uiState.debtMemberId = '';
  renderMemberPicker();
  byId('memberSearch').focus();
}

function ymd(date) {
  return date.getFullYear() + '-' + pad(date.getMonth() + 1, 2) + '-' + pad(date.getDate(), 2);
}

function periodRange(kind) {
  var now = new Date();
  var y = now.getFullYear();
  var m = now.getMonth();
  var d = now.getDate();
  if (kind === 'THIS_WEEK' || kind === 'LAST_WEEK') {
    var weekday = (now.getDay() + 6) % 7;
    var start = new Date(y, m, d - weekday - (kind === 'LAST_WEEK' ? 7 : 0));
    var end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return { from: ymd(start), to: ymd(end) };
  }
  if (kind === 'THIS_MONTH' || kind === 'LAST_MONTH') {
    var offset = kind === 'LAST_MONTH' ? -1 : 0;
    return { from: ymd(new Date(y, m + offset, 1)), to: ymd(new Date(y, m + offset + 1, 0)) };
  }
  if (kind === 'CUSTOM') {
    return { from: byId('debtFrom').value || '0000-01-01', to: byId('debtTo').value || '9999-12-31' };
  }
  return null;
}

function periodText(kind) {
  if (kind === 'ALL') return PERIOD_LABELS.ALL;
  var range = periodRange(kind);
  var text = formatDateOnly(range.from) + ' - ' + formatDateOnly(range.to);
  if (kind === 'CUSTOM') return text.replace('01/01/0000', 'awal').replace('31/12/9999', 'akhir');
  return PERIOD_LABELS[kind] + ' (' + text + ')';
}

function debtRows() {
  var status = byId('debtFilter').value;
  var range = periodRange(byId('debtPeriod').value);
  var memberId = byId('debtMember').value;
  return debtTransactions().filter(function (trx) {
    if (status === 'UNPAID' && trx.debtStatus === 'LUNAS') return false;
    if (status === 'PAID' && trx.debtStatus !== 'LUNAS') return false;
    if (memberId && trx.memberId !== memberId) return false;
    if (range) {
      var day = trx.timestamp.slice(0, 10);
      if (day < range.from || day > range.to) return false;
    }
    return true;
  });
}

function renderDebtMemberOptions() {
  var select = byId('debtMember');
  var current = select.value;
  select.innerHTML = '<option value="">Semua member</option>' + getData().members.slice().sort(function (a, b) {
    return (a.memberNo || 0) - (b.memberNo || 0);
  }).map(function (member) {
    return '<option value="' + escapeHtml(member.id) + '">' + memberCode(member) + ' - ' + escapeHtml(member.name) + '</option>';
  }).join('');
  select.value = current;
  byId('debtRange').hidden = byId('debtPeriod').value !== 'CUSTOM';
}

function debtItemsText(trx) {
  return (trx.items || []).map(function (line) {
    return line.name + ' x' + line.qty;
  }).join(', ');
}

function debtOwnerLabel(trx) {
  return trx.memberCode ? trx.memberCode + ' - ' + trx.debtorName : trx.debtorName;
}

function renderDebts() {
  renderDebtMemberOptions();
  var rows = debtRows();

  var unpaidByName = {};
  var unpaidTotal = 0;
  var paidTotal = 0;
  rows.forEach(function (trx) {
    if (trx.debtStatus === 'LUNAS') {
      paidTotal += trx.totalAmount;
      return;
    }
    unpaidByName[trx.debtorName] = (unpaidByName[trx.debtorName] || 0) + trx.totalAmount;
    unpaidTotal += trx.totalAmount;
  });
  var names = Object.keys(unpaidByName).sort();
  byId('debtTotal').innerHTML = rows.length
    ? names.map(function (name) { return summaryLine(name, formatRupiah(unpaidByName[name])); }).join('') +
      summaryLine('Belum lunas', formatRupiah(unpaidTotal), true) +
      summaryLine('Sudah lunas', formatRupiah(paidTotal))
    : '';

  byId('debtBody').innerHTML = rows.length
    ? rows.map(function (trx) {
        var paid = trx.debtStatus === 'LUNAS';
        return '<tr>' +
          '<td>' + escapeHtml(trx.debtorName) + (trx.memberCode ? '<br><small>' + escapeHtml(trx.memberCode) + '</small>' : '') +
          (trx.debtorNote ? '<br><small>' + escapeHtml(trx.debtorNote) + '</small>' : '') + '</td>' +
          '<td>' + formatDateTime(trx.timestamp) + '</td>' +
          '<td>' + shiftLabelOf(trx.shiftId) + '</td>' +
          '<td class="num">' + formatRupiah(trx.totalAmount) + '</td>' +
          '<td>' + (paid ? '<span class="badge badge-success">Lunas</span>' : '<span class="badge badge-danger">Belum lunas</span>') + '</td>' +
          '<td>' + (paid ? formatDateOnly(trx.paidAt) : '<button type="button" class="btn btn-small btn-primary" onclick="markDebtPaid(\'' + safeId(trx.id) + '\')">Tandai Lunas</button>') + '</td>' +
          '</tr>';
      }).join('')
    : '<tr><td colspan="6" class="empty">Tidak ada data hutang.</td></tr>';
}

function exportDebtCSV() {
  var rows = debtRows().map(function (trx) {
    return [
      trx.memberCode || '',
      trx.debtorName,
      trx.debtorNote || '',
      formatDateTime(trx.timestamp),
      shiftLabelOf(trx.shiftId),
      debtItemsText(trx),
      trx.totalAmount,
      trx.debtStatus === 'LUNAS' ? 'Lunas' : 'Belum Lunas',
      trx.paidAt ? formatDateTime(trx.paidAt) : ''
    ];
  });
  if (!rows.length) {
    showToast('Tidak ada data hutang pada filter ini.', true);
    return;
  }
  exportCSV('mahoni-hutang-' + todayDate() + '.csv', ['No. Member', 'Nama', 'Catatan', 'Tanggal', 'Shift', 'Barang', 'Nominal', 'Status', 'Tanggal Lunas'], rows);
}

function printHtml(html) {
  var root = byId('printRoot');
  root.innerHTML = html;
  document.body.classList.add('printing');
  var cleanup = function () {
    document.body.classList.remove('printing');
    root.innerHTML = '';
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
}

function printDebtReport() {
  var rows = debtRows().slice().sort(function (a, b) {
    return a.timestamp < b.timestamp ? -1 : 1;
  });
  if (!rows.length) {
    showToast('Tidak ada data hutang pada filter ini.', true);
    return;
  }
  var memberId = byId('debtMember').value;
  var member = memberId ? findMember(memberId) : null;
  var statusText = { UNPAID: 'Belum lunas', PAID: 'Lunas', ALL: 'Semua status' }[byId('debtFilter').value];
  var total = 0;
  var unpaid = 0;
  rows.forEach(function (trx) {
    total += trx.totalAmount;
    if (trx.debtStatus !== 'LUNAS') unpaid += trx.totalAmount;
  });

  var html = '<div class="pr-doc"><h1>Kasir Mahoni Space</h1><h2>Laporan Hutang Member</h2>' +
    '<p class="pr-meta">Periode: ' + escapeHtml(periodText(byId('debtPeriod').value)) + ' | Status: ' + statusText +
    ' | Dicetak: ' + formatDateTime(toLocalISO()) + '</p>';

  if (member) {
    html += '<table class="pr-table pr-identity"><tbody>' +
      '<tr><th>Nama</th><td>' + escapeHtml(member.name) + '</td><th>No. Member</th><td>' + memberCode(member) + '</td></tr>' +
      '<tr><th>Yayasan</th><td>' + escapeHtml(member.foundation) + '</td><th>Bagian</th><td>' + escapeHtml(member.department || '-') + '</td></tr>' +
      '<tr><th>NIK</th><td>' + maskNik(member.nik) + '</td><th>No. HP</th><td>' + escapeHtml(member.phone || '-') + '</td></tr>' +
      '</tbody></table>';
  } else {
    var groups = {};
    rows.forEach(function (trx) {
      var key = debtOwnerLabel(trx);
      var group = groups[key] || (groups[key] = { count: 0, total: 0, unpaid: 0 });
      group.count += 1;
      group.total += trx.totalAmount;
      if (trx.debtStatus !== 'LUNAS') group.unpaid += trx.totalAmount;
    });
    html += '<table class="pr-table"><thead><tr><th>Member</th><th class="num">Transaksi</th><th class="num">Total</th><th class="num">Belum lunas</th></tr></thead><tbody>' +
      Object.keys(groups).sort().map(function (key) {
        var group = groups[key];
        return '<tr><td>' + escapeHtml(key) + '</td><td class="num">' + group.count + '</td><td class="num">' + formatRupiah(group.total) + '</td><td class="num">' + formatRupiah(group.unpaid) + '</td></tr>';
      }).join('') + '</tbody></table>';
  }

  html += '<table class="pr-table"><thead><tr><th>Tanggal</th>' + (member ? '' : '<th>Member</th>') +
    '<th>Barang</th><th class="num">Nominal</th><th>Status</th><th>Tgl lunas</th></tr></thead><tbody>' +
    rows.map(function (trx) {
      return '<tr><td>' + formatDateTime(trx.timestamp) + '</td>' +
        (member ? '' : '<td>' + escapeHtml(debtOwnerLabel(trx)) + '</td>') +
        '<td>' + escapeHtml(debtItemsText(trx)) + '</td>' +
        '<td class="num">' + formatRupiah(trx.totalAmount) + '</td>' +
        '<td>' + (trx.debtStatus === 'LUNAS' ? 'Lunas' : 'Belum lunas') + '</td>' +
        '<td>' + (trx.paidAt ? formatDateOnly(trx.paidAt) : '-') + '</td></tr>';
    }).join('') + '</tbody></table>' +
    '<table class="pr-table pr-total"><tbody>' +
    '<tr><th>Total hutang</th><td class="num">' + formatRupiah(total) + '</td></tr>' +
    '<tr><th>Sudah lunas</th><td class="num">' + formatRupiah(total - unpaid) + '</td></tr>' +
    '<tr><th>Belum lunas</th><td class="num">' + formatRupiah(unpaid) + '</td></tr></tbody></table>' +
    '<div class="pr-sign"><div><span>' + (member ? 'Member' : 'Pengurus') + '</span><i></i><small>' + (member ? escapeHtml(member.name) : '') + '</small></div>' +
    '<div><span>Kasir</span><i></i><small></small></div></div></div>';

  printHtml(html);
}

function memberCardHtml(member) {
  var photo = safePhoto(member.photo);
  return '<div class="pc-card">' +
    '<div class="pc-head"><strong>KARTU MEMBER</strong><span>Koperasi Konsumen Karyawan Torabika &middot; Mahoni Space</span></div>' +
    '<div class="pc-body"><div class="pc-photo">' + (photo ? '<img src="' + photo + '" alt="">' : '<span>' + memberInitial(member) + '</span>') + '</div>' +
    '<div class="pc-info"><div class="pc-name">' + escapeHtml(member.name) + '</div>' +
    '<div class="pc-code">' + memberCode(member) + '</div>' +
    '<div class="pc-line">' + escapeHtml(member.foundation) + '</div>' +
    (member.department ? '<div class="pc-line">' + escapeHtml(member.department) + '</div>' : '') + '</div></div>' +
    '<div class="pc-foot">Tunjukkan kartu ini saat berhutang. Tidak dapat dipindahtangankan.</div></div>';
}

function printMemberCard(id) {
  var member = findMember(id);
  if (!member) return;
  printHtml('<div class="pc-sheet">' + memberCardHtml(member) + '</div>');
}

function printAllMemberCards() {
  var members = getData().members.filter(function (member) {
    return member.status === 'ACTIVE';
  }).sort(function (a, b) {
    return (a.memberNo || 0) - (b.memberNo || 0);
  });
  if (!members.length) {
    showToast('Belum ada member aktif.', true);
    return;
  }
  printHtml('<div class="pc-sheet">' + members.map(memberCardHtml).join('') + '</div>');
}

function initApp() {
  byId('reportDate').value = todayDate();
  updateClock();
  setInterval(updateClock, 30000);
  selectPayment('CASH');
  renderAll();
  updateInstallButton();
  registerServiceWorker();

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    if (uiState.modal) closeModal(false);
    else if (!byId('paySheet').hidden) closePaymentSheet();
  });

  byId('paySheet').addEventListener('click', function (event) {
    if (event.target === byId('paySheet')) closePaymentSheet();
  });

  byId('modalRoot').addEventListener('click', function (event) {
    if (event.target === byId('modalRoot')) closeModal(false);
  });

  startCloud();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
