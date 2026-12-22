'use strict';

var pendingSaleId = null;
let pendingSaleKey = '';

function restorePendingSale(userId) {
  pendingSaleKey = userId ? 'mahoniDesk.pending.' + userId : '';
  pendingSaleId = null;
  if (!pendingSaleKey) return;
  try {
    const id = window.sessionStorage.getItem(pendingSaleKey);
    if (id && /^TRX-[A-Za-z0-9_-]+$/.test(id)) pendingSaleId = id;
  } catch (err) {
    pendingSaleId = null;
  }
}

function rememberSale(id) {
  pendingSaleId = id;
  if (!pendingSaleKey) return;
  try {
    if (id) window.sessionStorage.setItem(pendingSaleKey, id);
    else window.sessionStorage.removeItem(pendingSaleKey);
  } catch (err) {
    if (id) showToast('Jangan muat ulang sampai transaksi dikonfirmasi.', true);
  }
}

async function verifyPreviousSale() {
  if (!pendingSaleId || !canSave()) return;
  const id = pendingSaleId;
  const ticket = cloud.session();
  setSaving(true);
  try {
    const recorded = await cloud.saleExists(id);
    if (ticket !== cloud.session() || id !== pendingSaleId) return;
    rememberSale(null);
    if (recorded) {
      clearCart();
      showToast(id + ' sudah tersimpan. Jangan bayar ulang.');
    } else {
      renderCart();
      showToast(id + ' belum tercatat. Periksa laporan dan keranjang sebelum membayar lagi.');
    }
  } catch (err) {
    if (ticket === cloud.session()) showToast('Status ' + id + ' belum pasti. Periksa koneksi lalu tekan Cek status.', true);
  } finally {
    setSaving(false);
  }
}
