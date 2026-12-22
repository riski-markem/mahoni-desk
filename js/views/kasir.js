'use strict';

mountView(String.raw`
    <section id="page-kasir" class="page">
      <div id="noShiftNotice" class="alert alert-info" hidden>
        <span>Belum ada shift aktif.</span>
        <button type="button" class="btn btn-small" onclick="openReport('shift')">Buka Shift</button>
      </div>

      <div class="pos-layout">
        <div class="pos-catalog">
          <div class="category-bar">
            <div class="chip-row" role="group" aria-label="Kategori">
              <button type="button" class="chip is-active" data-category="quick" onclick="setCategory('quick')">★ Cepat</button>
              <button type="button" class="chip" data-category="MINUMAN" onclick="setCategory('MINUMAN')">Minuman</button>
              <button type="button" class="chip" data-category="MAKANAN" onclick="setCategory('MAKANAN')">Makanan</button>
              <button type="button" class="chip" data-category="ROKOK" onclick="setCategory('ROKOK')">Rokok</button>
            </div>
          </div>
          <div id="searchWrap" class="search-wrap">
            <input type="search" id="catalogSearch" class="input" aria-label="Cari produk atau penitip" placeholder="Cari produk atau penitip" oninput="searchCatalog()" autocomplete="off">
            <button aria-label="Hapus pencarian" id="clearQuery" onclick="clearQueryText()" hidden>×</button>
          </div>
          <div id="catalogGrid" class="catalog-grid"></div>
        </div>

        <aside class="pos-cart">
          <div class="cart-head">
            <h2>Keranjang <span id="cartCount" class="count-pill">0</span></h2>
            <button type="button" class="btn btn-ghost btn-small" onclick="askClearCart()">Kosongkan</button>
          </div>
          <div id="cartList" class="cart-list"></div>
          <div class="cart-foot">
            <button id="cartToggle" aria-controls="cartList" aria-expanded="false" onclick="toggleCart()"><span id="unitCount"></span></button>
            <div class="cart-total">
              <span>Total</span>
              <strong id="cartTotal">Rp 0</strong>
            </div>
            <button type="button" id="payOpenBtn" class="btn btn-primary" onclick="openPayment()" disabled>Bayar</button>
          </div>
        </aside>
      </div>
    </section>
`);
