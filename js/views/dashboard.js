'use strict';

mountView(String.raw`
    <section id="page-dashboard" class="page is-active">
      <div class="overview">
        <h2 id="greeting"></h2><p id="localDate"></p>
        <span id="shiftStatus"></span>
        <button class="btn btn-primary" id="startShift" onclick="openReport('shift')">Buka Shift</button>
        <div class="metrics">
          <div>Penjualan hari ini<strong id="dailySales">…</strong></div>
          <div>Transaksi<strong id="dailyCount">…</strong></div>
        </div>
        <button id="lowStockBanner" onclick="showLowStock()" hidden><span id="lowStockList"></span><b>›</b></button>
      </div>
      <div class="launcher">
        <h2>Menu utama</h2>
        <button class="primaryTile" onclick="switchTab('kasir')"><span>Kasir<small>Mulai transaksi →</small></span></button>
        <div class="tiles">
          <button onclick="switchTab('titipan')">Titipan</button>
          <button onclick="switchTab('stok')">Stok</button>
          <button onclick="switchTab('member')">Member</button>
          <button onclick="openReport('shift')">Shift &amp; Laporan</button>
        </div>
      </div>
    </section>
`);
