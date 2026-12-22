'use strict';

mountView(String.raw`
    <section id="page-titipan" class="page">
      <div class="chip-row consign-views" role="group" aria-label="Bagian titipan">
        <button type="button" class="chip is-active" data-view="list" onclick="setConsignView('list')">Daftar</button>
        <button type="button" class="chip" data-view="form" onclick="setConsignView('form')">Input</button>
        <button type="button" class="chip" data-view="summary" onclick="setConsignView('summary')">Rekap Penitip</button>
      </div>

      <div id="consignPaneForm" class="card" hidden>
        <h2 id="consignFormTitle">Input Barang Titipan</h2>
        <form id="consignForm" class="form-grid" onsubmit="saveConsignment(event)">
          <input type="hidden" id="consignId">
          <label class="field">
            <span>Nama penitip</span>
            <input type="text" id="depositorName" class="input" list="depositorList" required autocomplete="off">
            <datalist id="depositorList"></datalist>
          </label>
          <label class="field">
            <span>Nama barang</span>
            <input type="text" id="consignItemName" class="input" required autocomplete="off">
          </label>
          <label class="field">
            <span>Kategori di kasir</span>
            <select id="consignCategory" class="input">
              <option value="MINUMAN">Minuman</option>
              <option value="MAKANAN">Makanan</option>
            </select>
          </label>
          <label class="field">
            <span>Harga jual</span>
            <input type="text" id="consignPrice" class="input" inputmode="numeric" autocomplete="off" data-money required oninput="updateConsignProfit()">
          </label>
          <div class="field">
            <span>Hak penitip / unit</span>
            <strong id="consignPayout" class="diff-value">Rp 0</strong>
          </div>
          <label class="field">
            <span>Jumlah awal</span>
            <input type="text" id="consignQty" class="input" inputmode="numeric" autocomplete="off" data-money required>
          </label>
          <div class="field">
            <span>Untung koperasi (10%) / unit</span>
            <strong id="consignProfit" class="diff-value">Rp 0</strong>
          </div>
          <div class="field">
            <span>Foto (opsional)</span>
            <div class="photo-row">
              <img id="consignPhotoPreview" class="photo-preview" alt="" hidden>
              <label class="btn btn-ghost btn-small photo-pick">
                Pilih / Ambil Foto
                <input type="file" id="consignPhoto" accept="image/*" hidden onchange="handlePhotoInput(event, 'consign')">
              </label>
              <button type="button" id="consignPhotoClear" class="btn btn-ghost btn-small" onclick="clearPhoto('consign')" hidden>Hapus Foto</button>
            </div>
          </div>
          <div class="form-actions">
            <button type="submit" id="consignSubmitBtn" class="btn btn-primary">Simpan Titipan</button>
            <button type="button" id="consignCancelBtn" class="btn btn-ghost" onclick="cancelEditConsign()" hidden>Batal</button>
          </div>
        </form>
      </div>

      <div id="consignPaneList" class="card">
        <input id="consignQuery" class="input" type="search" aria-label="Cari barang atau penitip" placeholder="Cari barang atau penitip" oninput="renderConsignments()">
        <div class="card-head">
          <h2>Daftar Titipan</h2>
          <select id="consignFilter" class="input input-compact" onchange="renderConsignments()">
            <option value="ACTIVE">Aktif</option>
            <option value="UNPAID">Belum dibayar</option>
            <option value="ALL">Semua</option>
            <option value="DONE">Selesai</option>
          </select>
        </div>
        <div id="consignList" class="stock-list"></div>
      </div>

      <div id="consignPaneSummary" class="card" hidden>
        <h2>Rekap per Penitip</h2>
        <div id="consignSummaryList" class="stock-list"></div>
      </div>
    </section>
`);
