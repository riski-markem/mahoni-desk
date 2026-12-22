'use strict';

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
  const query = byId('consignQuery').value.trim().toLowerCase();
  const sales = consignSalesIndex(data.transactions);
  const balances = new Map(data.consignmentItems.map(item => [item.id, consignBalance(item, sales)]));
  var rows = data.consignmentItems.slice().reverse().filter(function (item) {
    if (!(item.itemName + ' ' + item.depositorName).toLowerCase().includes(query)) return false;
    if (filter === 'ACTIVE') return isConsignSellable(item);
    if (filter === 'UNPAID') return consignUnpaidQty(item) > 0;
    if (filter === 'DONE') return isConsignSettled(item);
    return true;
  });

  byId('consignList').innerHTML = rows.length
    ? rows.map(function (item) {
        const balance = balances.get(item.id);
        var remaining = consignRemaining(item);
        var unitProfit = consignUnitProfit(item);
        var thumb = stockThumbnail(item.photo, item.itemName);
        var actions = '<div class="stock-actions">' +
          '<button type="button" class="btn btn-small btn-ghost" onclick="editConsignment(\'' + safeId(item.id) + '\')">Ubah</button>' +
          (consignUnpaidQty(item) > 0
            ? '<button type="button" class="btn btn-small btn-primary" onclick="payConsignment(\'' + safeId(item.id) + '\')">Bayar</button>'
            : '') +
          (isConsignSellable(item)
            ? '<button type="button" class="btn btn-small btn-ghost" onclick="takeRemaining(\'' + safeId(item.id) + '\')">Ambil Sisa</button>' +
              '<button type="button" class="btn btn-small btn-ghost" onclick="carryOver(\'' + safeId(item.id) + '\')">Tinggal</button>'
            : '') +
          '</div>';
        return '<article class="stock-card">' +
          '<div class="stock-main">' + thumb +
          '<div class="stock-info"><span class="stock-name">' + escapeHtml(item.itemName) + '</span>' +
          '<span class="stock-meta">Penitip: ' + escapeHtml(item.depositorName) + '</span>' +
          '<span class="stock-meta"><span class="badge badge-muted">' + CATEGORY_LABELS[consignCategory(item)] + '</span>' + consignStatusBadge(item) + consignPaymentBadge(item) + '</span></div>' +
          '<div class="stock-qty"><strong>' + remaining + '</strong><span>Sisa</span></div></div>' +
          '<dl class="stat-grid">' +
          statCell('Harga jual', formatRupiah(item.price)) +
          statCell('Harga setor', unitProfit === null ? '-' : formatRupiah(item.costPrice)) +
          statCell('Untung/unit', unitProfit === null ? '-' : formatRupiah(unitProfit)) +
          statCell('Awal / Terjual', item.initialQty + ' / ' + item.soldQty) +
          statCell('Belum dibayar', formatRupiah(balance.owed)) +
          statCell('Sudah dibayar', formatRupiah(balance.paid)) +
          '</dl>' + actions + '</article>';
      }).join('')
    : '<div class="empty">Belum ada data titipan.</div>';

  renderNameOptions('depositorList', data.consignmentItems.map(function (row) { return row.depositorName; }));

  var grouped = Object.create(null);
  data.consignmentItems.forEach(function (item) {
    var key = item.depositorName;
    if (!grouped[key]) grouped[key] = { sold: 0, value: 0, owed: 0, paid: 0, profit: 0, returned: 0, carried: 0, live: 0, unpaidItems: 0 };
    var group = grouped[key];
    const balance = balances.get(item.id);
    group.sold += item.soldQty;
    group.value += balance.revenue;
    group.owed += balance.owed;
    group.paid += balance.paid;
    if (consignUnpaidQty(item) > 0) group.unpaidItems += 1;
    if (typeof item.costPrice === 'number') group.profit += balance.profit;
    group.returned += item.returnedQty;
    if (item.status === 'CARRIED_OVER') group.carried += consignRemaining(item);
    if (isConsignSellable(item)) group.live += consignRemaining(item);
  });

  var names = Object.keys(grouped).sort(function (a, b) {
    return (grouped[b].owed - grouped[a].owed) || (a < b ? -1 : a > b ? 1 : 0);
  });
  const archived = new Set(names.filter(name => grouped[name].owed === 0 && grouped[name].live === 0));
  var visible = showDepositorArchive ? names : names.filter(function (name) { return !archived.has(name); });

  var toggle = archived.size
    ? '<button type="button" class="btn btn-small btn-ghost" onclick="toggleDepositorArchive()">' +
      (showDepositorArchive ? 'Sembunyikan arsip' : 'Tampilkan arsip (' + archived.size + ')') + '</button>'
    : '';

  byId('consignSummaryList').innerHTML = toggle + (visible.length
    ? visible.map(function (name) {
        var g = grouped[name];
        return '<article class="stock-card">' +
          '<div class="stock-main"><div class="stock-info"><span class="stock-name">' + escapeHtml(name) + '</span>' +
          '<span class="stock-meta">' + (g.owed > 0
            ? '<span class="badge badge-warning">Belum dibayar</span>'
            : g.live > 0 ? '<span class="badge badge-consign">Barang masih dijual</span>' : '<span class="badge badge-success">Lunas</span>') +
          '</span></div></div>' +
          '<dl class="stat-grid">' +
          statCell('Belum dibayar', formatRupiah(g.owed)) +
          statCell('Sudah dibayar', formatRupiah(g.paid)) +
          statCell('Terjual', g.sold) +
          statCell('Nilai terjual', formatRupiah(g.value)) +
          statCell('Untung koperasi', formatRupiah(g.profit)) +
          statCell('Sisa dijual', g.live) +
          statCell('Diambil / Ditinggal', g.returned + ' / ' + g.carried) +
          '</dl>' +
          (g.owed > 0
            ? '<div class="stock-actions"><button type="button" class="btn btn-small btn-primary" onclick="payDepositorBy(\'' + depositorToken(name) + '\')">Bayar Penitip</button></div>'
            : '') +
          '</article>';
      }).join('')
    : '<div class="empty">Tidak ada penitip yang perlu diurus.</div>');
}
