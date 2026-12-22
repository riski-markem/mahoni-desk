'use strict';

mountView(String.raw`
    <section id="page-laporan" class="page">
      <div class="chip-row sub-views report-views" role="group" aria-label="Bagian laporan">
        <button type="button" class="chip is-active" data-view="shift" onclick="setReportView('shift')">Shift</button>
        <button type="button" class="chip" data-view="sales" onclick="setReportView('sales')">Penjualan</button>
        <button type="button" class="chip" data-view="debt" onclick="setReportView('debt')">Hutang</button>
        <button type="button" class="chip" data-view="settings" onclick="setReportView('settings')">Akun</button>
      </div>

      <div id="reportPaneShift" class="card">
        <h2>Kontrol Shift</h2>

        <form id="openShiftPanel" class="form-grid" onsubmit="openShift(event)">
          <div id="handoverInfo" class="summary-box" hidden></div>
          <label class="field">
            <span>Nama kasir</span>
            <input type="text" id="openCashier" class="input" required autocomplete="off">
          </label>
          <label class="field">
            <span>Nomor shift</span>
            <select id="openShiftNumber" class="input">
              <option value="1">Shift 1 (07.00 - 15.00)</option>
              <option value="2">Shift 2 (15.00 - 23.00)</option>
              <option value="3">Shift 3 (23.00 - 07.00)</option>
            </select>
          </label>
          <label class="field">
            <span>Modal awal tunai</span>
            <input type="text" id="openingCash" class="input" inputmode="numeric" autocomplete="off" data-money required>
          </label>
          <div class="form-actions">
            <button type="submit" class="btn btn-primary">Buka Shift</button>
          </div>
        </form>

        <div id="activeShiftPanel" hidden>
          <div id="activeShiftInfo" class="info-grid"></div>
          <div id="closeSummary" class="summary-box"></div>
          <div class="form-grid">
            <label class="field">
              <span>Uang tunai fisik di laci</span>
              <input type="text" id="physicalCash" class="input" inputmode="numeric" autocomplete="off" data-money oninput="updateCloseDiff()">
            </label>
            <label class="field">
              <span>Catatan serah terima (opsional)</span>
              <input type="text" id="handoverNote" class="input" maxlength="300" autocomplete="off" placeholder="Stok menipis, hutang belum dicatat, dll.">
            </label>
            <div class="field">
              <span>Selisih</span>
              <strong id="cashDiff" class="diff-value">Rp 0</strong>
            </div>
            <div class="form-actions">
              <button type="button" class="btn btn-danger" onclick="closeShift()">Tutup Shift</button>
            </div>
          </div>
        </div>
      </div>

      <div id="reportPaneSales" class="card" hidden>
        <div class="card-head">
          <h2>Rekap Penjualan</h2>
          <select id="reportPeriod" class="input input-compact" onchange="renderReports()" aria-label="Periode laporan">
            <option value="DAY">Harian</option>
            <option value="WEEK">Mingguan</option>
            <option value="MONTH">Bulanan</option>
          </select>
          <input type="date" id="reportDate" class="input input-compact" onchange="renderReports()">
        </div>
        <div id="dailySummary" class="info-grid"></div>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Shift</th>
                <th>Kasir</th>
                <th class="num">Cash</th>
                <th class="num">QR</th>
                <th class="num">Hutang</th>
                <th class="num">Koperasi</th>
                <th class="num">Titipan</th>
                <th class="num">Total</th>
              </tr>
            </thead>
            <tbody id="shiftReportBody"></tbody>
          </table>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-ghost" onclick="exportSalesCSV()">Ekspor Penjualan Excel</button>
          <button type="button" class="btn btn-ghost" onclick="printMonthlyReport()">Cetak Laporan Bulanan</button>
          <button type="button" class="btn btn-ghost" onclick="exportMonthlyReportXLSX()">Excel Laporan Bulanan</button>
        </div>
      </div>

      <div id="reportPaneDebt" class="card" hidden>
        <div class="card-head">
          <h2>Rekap Hutang Gajian</h2>
          <select id="debtFilter" class="input input-compact" onchange="renderDebts()">
            <option value="UNPAID">Belum lunas</option>
            <option value="ALL">Semua</option>
            <option value="PAID">Lunas</option>
          </select>
        </div>
        <div class="card-head">
          <select id="debtPeriod" class="input input-compact" onchange="renderDebts()" aria-label="Periode hutang">
            <option value="ALL">Semua waktu</option>
            <option value="WEEK">Per minggu</option>
            <option value="MONTH">Per bulan</option>
          </select>
          <input type="date" id="debtDate" class="input input-compact" onchange="renderDebts()" aria-label="Tanggal acuan periode hutang">
        </div>
        <div id="debtTotal" class="summary-box"></div>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Tanggal</th>
                <th>Shift</th>
                <th class="num">Nominal</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody id="debtBody"></tbody>
          </table>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-ghost" onclick="exportDebtCSV()">Ekspor Hutang Excel</button>
          <button type="button" class="btn btn-ghost" onclick="exportConsignmentCSV()">Ekspor Titipan Excel</button>
        </div>
      </div>

      <div id="reportPaneSettings" hidden>
      <div class="card">
        <h2>Akun</h2>
        <div class="info-card">
          <span>Masuk sebagai</span>
          <strong id="accountEmail">-</strong>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-ghost" onclick="logout()">Keluar</button>
          <button type="button" id="installBtn" class="btn btn-primary" onclick="installApp()" hidden>Instal</button>
        </div>
      </div>

      <div class="card">
        <h2>Cadangan Data</h2>
        <div class="btn-row">
          <button type="button" class="btn btn-primary" onclick="exportBackupJSON()">Unduh Backup JSON</button>
          <button type="button" class="btn btn-ghost" onclick="document.getElementById('importFile').click()">Pulihkan dari Backup</button>
          <button type="button" class="btn btn-danger" onclick="confirmResetData()">Hapus Semua Data</button>
        </div>
        <input type="file" id="importFile" accept="application/json,.json" hidden onchange="importBackup(event)">
      </div>
      </div>
    </section>
`);
