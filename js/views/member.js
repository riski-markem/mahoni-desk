'use strict';

mountView(String.raw`
    <section id="page-member" class="page">
      <div class="chip-row sub-views member-views" role="group" aria-label="Bagian member" style="flex-wrap:wrap;max-width:880px;border-radius:26px">
        <button type="button" class="chip is-active" data-view="list" style="flex:1 1 150px" onclick="setMemberView('list')">Daftar Member</button>
        <button type="button" class="chip" data-view="form" style="flex:1 1 150px" onclick="setMemberView('form')">Daftar Baru</button>
        <button type="button" class="chip" style="flex:1 1 150px" onclick="pickMemberImport()">Import Member</button>
        <a class="chip" href="templates/template-import-member.xlsx" style="flex:1 1 150px;display:flex;align-items:center;justify-content:center;color:inherit;text-decoration:none" download>Unduh Template</a>
        <input type="file" id="memberImportFile" accept=".xlsx" hidden onchange="handleMemberImport(event)">
      </div>

      <div id="memberPaneForm" class="card" hidden>
        <h2 id="memberFormTitle">Daftar Member Baru</h2>
        <form id="memberForm" class="form-grid" onsubmit="saveMember(event)" autocomplete="off">
          <input type="hidden" id="memberId">
          <div class="field">
            <span>No. Member</span>
            <strong id="memberNoText" class="member-no">MBR-0001</strong>
          </div>
          <label class="field">
            <span>Nama lengkap</span>
            <input type="text" id="memberName" class="input" required autocomplete="off">
          </label>
          <label class="field">
            <span>NIK (Nomor Induk Karyawan)</span>
            <input type="text" id="memberNik" class="input" maxlength="30" autocomplete="off" autocapitalize="characters" required>
          </label>
          <label class="field">
            <span>Yayasan</span>
            <input type="text" id="memberFoundation" class="input" list="foundationList" required autocomplete="off">
            <datalist id="foundationList"></datalist>
          </label>
          <label class="field">
            <span>Bagian / Departemen (opsional)</span>
            <input type="text" id="memberDept" class="input" autocomplete="off">
          </label>
          <label class="field">
            <span>No. HP / WA (opsional)</span>
            <input type="tel" id="memberPhone" class="input" inputmode="tel" autocomplete="off">
          </label>
          <label class="field">
            <span>Plafon hutang (kosong = tanpa batas)</span>
            <input type="text" id="memberLimit" class="input" inputmode="numeric" autocomplete="off" data-money>
          </label>
          <label class="field">
            <span>PIN verifikasi</span>
            <input type="password" id="memberPinInput" class="input" inputmode="numeric" maxlength="6" placeholder="PIN 4-6 digit (wajib)" autocomplete="new-password">
          </label>
          <label class="field">
            <span>Status</span>
            <select id="memberStatus" class="input">
              <option value="ACTIVE">Aktif</option>
              <option value="INACTIVE">Nonaktif</option>
            </select>
          </label>
          <label class="field">
            <span>Catatan (opsional)</span>
            <input type="text" id="memberNote" class="input" autocomplete="off">
          </label>
          <div class="field">
            <span>Foto (opsional)</span>
            <div class="photo-row">
              <img id="memberPhotoPreview" class="photo-preview" alt="" hidden>
              <label class="btn btn-ghost btn-small photo-pick">
                Pilih / Ambil Foto
                <input type="file" id="memberPhoto" accept="image/*" hidden onchange="handlePhotoInput(event, 'member')">
              </label>
              <button type="button" id="memberPhotoClear" class="btn btn-ghost btn-small" onclick="clearPhoto('member')" hidden>Hapus Foto</button>
            </div>
          </div>
          <div class="form-actions">
            <button type="submit" id="memberSubmitBtn" class="btn btn-primary">Simpan Member</button>
            <button type="button" id="memberCancelBtn" class="btn btn-ghost" onclick="cancelEditMember()" hidden>Batal</button>
          </div>
        </form>
      </div>

      <div id="memberPaneList" class="card">
        <div class="card-head">
          <h2>Daftar Member</h2>
          <span id="memberCount" class="count-pill">0 member</span>
        </div>
        <div class="member-toolbar">
          <input type="search" id="memberQuery" class="input" placeholder="Cari nama, No. Member, NIK, yayasan" aria-label="Cari member" autocomplete="off" oninput="renderMembers()">
          <select id="memberFilter" class="input input-compact" aria-label="Filter status" onchange="renderMembers()">
            <option value="ALL">Semua</option>
            <option value="ACTIVE">Aktif</option>
            <option value="INACTIVE">Nonaktif</option>
          </select>
        </div>
        <div id="memberList" class="stock-list"></div>
      </div>
    </section>
`);
