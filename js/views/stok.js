'use strict';

mountView(String.raw`
    <section id="page-stok" class="page">
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px">
        <div class="chip-row sub-views stock-views" role="group" aria-label="Bagian stok" style="flex:1 1 320px;margin:0">
          <button type="button" class="chip is-active" data-view="list" onclick="setStockView('list')">Stok Koperasi</button>
          <button type="button" class="chip" data-view="form" onclick="setStockView('form')">Tambah Produk</button>
        </div>
        <div class="btn-row" style="margin:0">
          <button type="button" class="btn btn-primary btn-small" style="border-radius:999px" onclick="pickProductImport()">Import Produk</button>
          <a class="btn btn-ghost btn-small" href="templates/template-import-produk.xlsx" style="border-radius:999px;text-decoration:none;background:var(--surface);border-color:var(--line)" download>Unduh Template</a>
          <input type="file" id="productImportFile" accept=".xlsx" hidden onchange="handleProductImport(event)">
        </div>
      </div>

      <div id="stockPaneForm" class="card" hidden>
        <h2 id="productFormTitle">Tambah Produk Koperasi</h2>
        <form id="productForm" class="form-grid" onsubmit="saveProduct(event)">
          <input type="hidden" id="productId">
          <label class="field">
            <span>Nama produk</span>
            <input type="text" id="productName" class="input" required autocomplete="off">
          </label>
          <label class="field">
            <span>Kategori</span>
            <select id="productCategory" class="input">
              <option value="MINUMAN">Minuman</option>
              <option value="MAKANAN">Makanan</option>
              <option value="ROKOK">Rokok</option>
            </select>
          </label>
          <label class="field">
            <span>Harga jual</span>
            <input type="text" id="productPrice" class="input" inputmode="numeric" autocomplete="off" data-money required>
          </label>
          <label class="field">
            <span>Harga modal per satuan</span>
            <input type="text" id="productCost" class="input" inputmode="numeric" autocomplete="off" placeholder="Kosongkan jika belum diketahui" data-money>
          </label>
          <label class="field">
            <span>Stok saat ini</span>
            <input type="text" id="productStock" class="input" inputmode="numeric" autocomplete="off" data-money required>
          </label>
          <label class="field">
            <span>Batas stok minimum</span>
            <input type="text" id="productMinStock" class="input" inputmode="numeric" autocomplete="off" data-money required>
          </label>
          <div class="field">
            <span>Foto (opsional)</span>
            <div class="photo-row">
              <img id="productPhotoPreview" class="photo-preview" alt="" hidden>
              <label class="btn btn-ghost btn-small photo-pick">
                Pilih / Ambil Foto
                <input type="file" id="productPhoto" accept="image/*" hidden onchange="handlePhotoInput(event, 'product')">
              </label>
              <button type="button" id="productPhotoClear" class="btn btn-ghost btn-small" onclick="clearPhoto('product')" hidden>Hapus Foto</button>
            </div>
          </div>
          <div class="form-actions">
            <button type="submit" id="productSubmitBtn" class="btn btn-primary">Simpan Produk</button>
            <button type="button" id="productCancelBtn" class="btn btn-ghost" onclick="cancelEditProduct()" hidden>Batal</button>
          </div>
        </form>
      </div>

      <div id="stockPaneList" class="card">
        <div class="card-head">
          <h2>Stok Koperasi</h2>
          <span id="lowStockCount" class="count-pill">0 menipis</span>
        </div>
        <div class="filters"><input type="search" class="input" id="stockQuery" aria-label="Cari produk" placeholder="Cari produk" oninput="renderProducts()"><select class="input" id="stockFilter" aria-label="Filter stok" onchange="renderProducts()"><option value="all">Semua</option><option value="low">Menipis</option><option value="empty">Habis</option></select></div>
        <div id="productBody" class="stock-list"></div>
      </div>
    </section>
`);
