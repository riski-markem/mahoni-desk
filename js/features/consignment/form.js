'use strict';

function updateConsignProfit() {
  var price = toAmount(byId('consignPrice').value);
  var share = consignCoopShare(price);
  var node = byId('consignProfit');
  node.textContent = formatRupiah(share);
  node.classList.toggle('is-positive', share > 0);
  byId('consignPayout').textContent = formatRupiah(price - share);
}

function matchDepositor(name) {
  var key = name.toLowerCase();
  var known = getData().consignmentItems.find(function (item) {
    return item.depositorName.toLowerCase() === key;
  });
  return known ? known.depositorName : name;
}

async function saveConsignment(event) {
  event.preventDefault();
  if (!canSave()) return;
  var depositor = matchDepositor(byId('depositorName').value.trim());
  var itemName = byId('consignItemName').value.trim();
  var category = byId('consignCategory').value === 'MINUMAN' ? 'MINUMAN' : 'MAKANAN';
  var price = toAmount(byId('consignPrice').value);
  var qty = toAmount(byId('consignQty').value);
  if (!depositor || !itemName || price < 1 || qty < 1) {
    showToast('Lengkapi nama penitip, barang, harga jual, dan jumlah.', true);
    return;
  }
  var data = getData();
  var editingId = byId('consignId').value;
  if (editingId && !editStillCurrent('consign', findRecord('consignmentItems', editingId))) return;
  var fields = {
    depositorName: depositor,
    itemName: itemName,
    category: category,
    price: price,
    costPrice: price - consignCoopShare(price),
    initialQty: qty
  };
  if (editingId) {
    var existing = findConsignment(editingId);
    if (!existing) {
      resetConsignForm();
      showToast('Titipan tidak ditemukan.', true);
      return;
    }
    var used = existing.soldQty + existing.returnedQty;
    if (qty < used) {
      showToast('Jumlah awal tidak boleh kurang dari ' + used + ' (sudah terjual atau diambil).', true);
      byId('consignQty').focus();
      return;
    }
    if (existing.soldQty && existing.price === price && typeof existing.costPrice === 'number') {
      fields.costPrice = existing.costPrice;
    }
    if (existing.soldQty > 0 && existing.price !== price) {
      const history = consignSalesIndex().get(existing.id);
      const paidQty = (existing.payments || []).reduce((sum, pay) => sum + pay.qty, 0);
      if (!history || history.qty !== existing.soldQty || history.knownQty !== existing.soldQty ||
          paidQty !== (existing.paidQty || 0)) {
        return showToast('Riwayat harga belum lengkap. Gunakan entri baru untuk harga berbeda.', true);
      }
    }
    Object.assign(existing, fields);
    if (existing.status === 'CARRIED_OVER') existing.carriedOverQty = consignRemaining(existing);
    applyPhotoChange(existing, uiState.photos.consign);
  } else {
    var created = Object.assign({ id: generateId('TTP') }, fields, {
      soldQty: 0,
      returnedQty: 0,
      carriedOverQty: 0,
      status: 'ACTIVE',
      createdAt: toLocalISO()
    });
    applyPhotoChange(created, uiState.photos.consign);
    data.consignmentItems.push(created);
  }
  var saved = editingId && uiState.photos.consign === undefined
    ? await commitRecord('consignmentItems', existing) : await commit();
  if (!saved) return;
  resetConsignForm();
  renderActivePage();
  setConsignView('list');
  showToast('Titipan ' + itemName + (editingId ? ' diperbarui.' : ' dari ' + depositor + ' disimpan.'));
}

function resetConsignForm() {
  resetEntryForm('consign', 'Input Barang Titipan', 'Simpan Titipan');
  updateConsignProfit();
}

function cancelEditConsign() {
  resetConsignForm();
  setConsignView('list');
}

function editConsignment(id) {
  var item = findConsignment(id);
  if (!item) return;
  rememberEdit('consign', item);
  byId('consignId').value = item.id;
  byId('depositorName').value = item.depositorName;
  byId('consignItemName').value = item.itemName;
  byId('consignCategory').value = consignCategory(item);
  setMoney('consignPrice', item.price);
  setMoney('consignQty', item.initialQty);
  showEditControls('consign', 'Ubah Barang Titipan', item.photo);
  updateConsignProfit();
  setConsignView('form');
}
