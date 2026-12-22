'use strict';

function switchTab(name) {
  uiState.activeTab = name;
  document.querySelectorAll('.page').forEach(function (page) {
    page.classList.toggle('is-active', page.id === 'page-' + name);
  });
  updateHeader(name);
  document.body.classList.toggle('kasir-mode', name === 'kasir');
  window.scrollTo(0, 0);
  renderActivePage();
}

function setSubview(group, view, panes) {
  const viewKey = group + 'View';
  if (view === 'form' && uiState[viewKey] !== 'form') listScroll = window.scrollY;
  uiState[viewKey] = view;
  panes.forEach(function (name) {
    const pane = byId(group + 'Pane' + name.charAt(0).toUpperCase() + name.slice(1));
    if (pane) pane.hidden = name !== view;
  });
  document.querySelectorAll('.' + group + '-views .chip').forEach(function (chip) {
    chip.classList.toggle('is-active', chip.getAttribute('data-view') === view);
  });
  window.scrollTo(0, 0);
}

function setConsignView(view) {
  setSubview('consign', view, ['form', 'list', 'summary']);
}

function setStockView(view) {
  setSubview('stock', view, ['form', 'list']);
}

function setReportView(view) {
  setSubview('report', view, ['shift', 'sales', 'debt', 'settings']);
  if (uiState.activeTab === 'laporan') renderReportPane();
}

function setMemberView(view) {
  setSubview('member', view, ['list', 'form']);
}
