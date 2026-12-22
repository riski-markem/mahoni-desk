'use strict';

mountView(String.raw`
  <div id="paySheet" class="sheet-root" hidden>
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="paySheetTitle">
      <div class="sheet-head">
        <h3 id="paySheetTitle">Pembayaran</h3>
        <button type="button" class="sheet-close" aria-label="Tutup" onclick="closePaymentSheet()">&times;</button>
      </div>

      <div class="sheet-total">
        <span>Total tagihan</span>
        <strong id="payTotal">Rp 0</strong>
      </div>

      <div class="payment-methods" role="group" aria-label="Metode pembayaran">
        <button type="button" class="pay-btn is-active" data-method="CASH" onclick="selectPayment('CASH')">Cash</button>
        <button type="button" class="pay-btn" data-method="QR" onclick="selectPayment('QR')">Transfer / QR</button>
        <button type="button" class="pay-btn" data-method="HUTANG" onclick="selectPayment('HUTANG')">Hutang</button>
      </div>

      <div id="cashFields" class="pay-fields">
        <input type="text" id="cashReceived" class="input" inputmode="numeric" autocomplete="off" data-money placeholder="Uang diterima" aria-label="Uang diterima" oninput="calcChange()">
        <div class="quick-cash" id="quickCash"></div>
      </div>

      <div id="qrFields" class="pay-fields" hidden>
        <input type="text" id="qrNote" class="input" placeholder="Catatan referensi (opsional)" aria-label="Catatan referensi">
      </div>

      <div id="debtFields" class="pay-fields" hidden>
        <div id="memberSearchWrap" class="member-search">
          <input type="text" id="memberSearch" class="input" placeholder="Cari nama / No. Member (wajib)" aria-label="Cari member" autocomplete="off" oninput="searchMembers()">
          <div id="memberResults" class="member-results"></div>
        </div>
        <div id="memberPicked" class="member-picked" hidden>
          <div class="member-picked-head">
            <div id="memberPickedInfo" class="member-picked-info"></div>
            <button type="button" class="btn btn-ghost btn-small" onclick="clearPickedMember()">Ganti</button>
          </div>
          <div id="debtPinRow" class="member-pin-row">
            <input type="password" id="debtPin" class="input" inputmode="numeric" maxlength="6" placeholder="PIN member" aria-label="PIN member" autocomplete="off">
            <button type="button" class="btn btn-primary" onclick="verifyMemberPin()">Verifikasi</button>
          </div>
          <div id="debtVerified" class="member-verified" hidden>PIN terverifikasi</div>
        </div>
        <input type="text" id="debtorNote" class="input" placeholder="Catatan (opsional)" aria-label="Catatan" autocomplete="off">
      </div>

      <div class="checkout-row">
        <div class="change-row" id="changeRow">
          <span>Kembalian</span>
          <strong id="cashChange">Rp 0</strong>
        </div>
        <button type="button" id="checkoutBtn" class="btn btn-primary" onclick="checkout()">Konfirmasi Bayar</button>
      </div>
    </div>
  </div>
`);
