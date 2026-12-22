'use strict';

function updateHeader(name) {
  const home = name === 'dashboard';
  document.body.classList.toggle('home-mode', home);
  byId('pageTitle').textContent = {dashboard:APP_NAME, kasir:'Kasir', stok:'Stok', titipan:'Titipan', member:'Member', laporan:'Shift & Laporan'}[name];
  byId('backBtn').hidden = home;
  byId('accountBtn').hidden = byId('storeIcon').hidden = !home;
  byId('shiftBadge').hidden = home;
  toggleCart(false);
}

function openReport(view) {
  setReportView(view);
  switchTab('laporan');
}

function renderDashboard() {
  const now = new Date();
  const hour = now.getHours();
  const shift = getActiveShift();
  const account = byId('accountEmail').textContent.split('@')[0];
  const name = shift ? shift.cashierName : account;
  const greeting = hour < 11 ? 'pagi' : hour < 15 ? 'siang' : hour < 18 ? 'sore' : 'malam';
  byId('greeting').textContent = 'Selamat ' + greeting + ', ' + name;
  byId('accountBtn').textContent = (account[0] || 'M').toUpperCase();
  byId('localDate').textContent = now.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  byId('shiftStatus').textContent = shift ? '●  Shift ' + shift.shiftNumber + ' aktif' : 'Belum ada shift aktif';
  byId('startShift').hidden = !!shift;
  const ids = shiftsForReportDate(todayDate()).map(s => s.id);
  let sales = 0;
  let count = 0;
  totalsForShifts(ids).forEach(totals => {
    sales += totals.total;
    count += totals.count;
  });
  byId('dailySales').textContent = formatRupiah(sales);
  byId('dailyCount').textContent = count;
}

setInterval(() => {
  if (cloud.isReady() && uiState.activeTab === 'dashboard') renderDashboard();
}, 60000);

function showLowStock() {
  byId('stockQuery').value = '';
  byId('stockFilter').value = 'low';
  setStockView('list');
  switchTab('stok');
}

function searchCatalog() {
  renderCatalog();
  byId('catalogGrid').scrollTop = 0;
}

function clearQueryText() {
  byId('catalogSearch').value = '';
  searchCatalog();
  byId('catalogSearch').focus();
}

function toggleCart(open) {
  if (open === undefined) open = !cartPanel.classList.contains('expanded');
  cartPanel.classList.toggle('expanded', open);
  byId('cartToggle').setAttribute('aria-expanded', String(open));
  byId('cartToggle').setAttribute('aria-label', (open ? 'Tutup' : 'Buka') + ' keranjang, ' + byId('unitCount').textContent);
}

async function askClearCart() {
  if (pendingSaleId) return verifyPreviousSale();
  if (uiState.cart.length && await confirmAction('Kosongkan keranjang?', 'Semua item dalam pesanan ini akan dihapus.', 'Kosongkan', true)) clearCart();
}

let cartTouchY;
const cartPanel = document.querySelector('.pos-cart');
cartPanel.addEventListener('touchstart', e => {
  cartTouchY = e.target.closest('.cart-foot,.cart-head') ? e.touches[0].clientY : null;
}, { passive: true });
cartPanel.addEventListener('touchend', e => {
  if (cartTouchY == null) return;
  const swipeDistance = e.changedTouches[0].clientY - cartTouchY;
  if (Math.abs(swipeDistance) > 40) toggleCart(swipeDistance < 0);
  cartTouchY = null;
}, { passive: true });

let orderShiftId;
function clearOrderSession() {
  uiState.cart = [];
  byId('catalogSearch').value = '';
  byId('memberQuery').value = '';
  closePaymentSheet();
  resetPaymentFields();
  setCategory('quick');
  toggleCart(false);
}

function checkOrderContext() {
  const active = getActiveShift();
  const id = active ? active.id : null;
  if (orderShiftId !== undefined && id !== orderShiftId) {
    if (uiState.cart.length) showToast('Shift berubah. Keranjang telah dikosongkan.');
    clearOrderSession();
    renderCart();
  }
  orderShiftId = id;
}

function resetDesk() {
  byId('openShiftPanel').reset();
  orderShiftId = undefined;
  clearOrderSession();
  const fields = ['consignQuery', 'stockQuery', 'physicalCash', 'openingCash', 'openCashier'];
  for (const id of fields) byId(id).value = '';
  byId('stockFilter').value = 'all';
  byId('consignFilter').value = 'ACTIVE';
  setStockView('list');
  setMemberView('list');
  setConsignView('list');
  setReportView('shift');
}

const editForms = {
  stok: { view: 'stockView', formId: 'productForm', cancel: cancelEditProduct },
  member: { view: 'memberView', formId: 'memberForm', cancel: cancelEditMember },
  titipan: { view: 'consignView', formId: 'consignForm', cancel: cancelEditConsign }
};
let listScroll = 0;
document.addEventListener('input', e => {
  if (e.target.form) e.target.form.dataset.dirty = '1';
});
document.addEventListener('reset', e => { delete e.target.dataset.dirty; });
function currentForm() {
  const entry = editForms[uiState.activeTab];
  if (entry && uiState[entry.view] === 'form') return byId(entry.formId);
  if (uiState.activeTab === 'laporan' && uiState.reportView === 'shift' && !getActiveShift()) {
    return byId('openShiftPanel');
  }
}

async function discardEdits() {
  const form = currentForm();
  if (form && form.dataset.dirty) {
    if (!await confirmAction('Buang perubahan?', 'Perubahan yang belum disimpan akan hilang.', 'Buang', true)) return false;
    form.reset();
  }
  return true;
}

async function goBack() {
  if (!byId('paySheet').hidden) return closePaymentSheet();
  if (cartPanel.classList.contains('expanded') && byId('cartToggle').offsetWidth) return toggleCart(false);
  if (!await discardEdits()) return;
  const entry = editForms[uiState.activeTab];
  if (entry && uiState[entry.view] === 'form') {
    entry.cancel();
    window.scrollTo(0, listScroll);
    return;
  }
  if (uiState.activeTab === 'titipan' && uiState.consignView === 'summary') {
    setConsignView('list');
    return;
  }
  switchTab('dashboard');
}

document.addEventListener('click', async e => {
  const button = e.target.closest('button[data-view],button[id$="CancelBtn"]');
  const form = currentForm();
  if (!button || !form || !form.dataset.dirty || button.classList.contains('is-active')) return;
  e.stopImmediatePropagation();
  if (!await discardEdits()) return;
  const entry = editForms[uiState.activeTab];
  if (entry) entry.cancel();
  if (button.dataset.view) button.click();
}, true);

if (window.visualViewport) {
  const resizeVisibleArea = () => {
    const viewport = window.visualViewport;
    if (viewport.scale !== 1) return;
    document.documentElement.style.setProperty('--visible-h', viewport.height+'px');
    document.documentElement.style.setProperty('--visible-top', viewport.offsetTop+'px');
  };
  window.visualViewport.addEventListener('resize', resizeVisibleArea);
  window.visualViewport.addEventListener('scroll', resizeVisibleArea);
  resizeVisibleArea();
}
