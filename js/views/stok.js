'use strict';

mountView(String.raw`
    <section id="page-stok" class="page">
      <div class="chip-row sub-views stock-views" role="group" aria-label="Bagian stok" style="flex-wrap:wrap;max-width:880px;border-radius:26px">
        <button type="button" class="chip is-active" data-view="list" style="flex:1 1 150px" onclick="setStockView('list')">Stok Koperasi</button>
        <button type="button" class="chip" data-view="form" style="flex:1 1 150px" onclick="setStockView('form')">Tambah Produk</button>
        <button type="button" class="chip" style="flex:1 1 150px" onclick="pickProductImport()">Import Produk</button>
        <a class="chip" href="templates/template-import-produk.xlsx" style="flex:1 1 150px;display:flex;align-items:center;justify-content:center;color:inherit;text-decoration:none" download>Unduh Template</a>
        <input type="file" id="productImportFile" accept=".xlsx" hidden onchange="handleProductImport(event)">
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
