/* BarberOps — aplikasi klien (vanilla JS, single-page, hash routing) */
(function () {
  'use strict'

  const state = {
    cfg: null,          // { clerkPublishableKey, devAuth }
    clerk: null,
    token: null,
    devUser: null,
    me: null,           // /me response
    route: '',
    flash: null,        // {type, text}
    busy: false,
  }

  const DEV_USERS = [
    { clerkId: 'user_dev_founder', label: 'Founder (founder@example.com)' },
    { clerkId: 'user_dev_capfounder', label: 'Capster pendiri (founder.capster@example.com)' },
    { clerkId: 'user_dev_owner', label: 'Owner (owner@example.com)' },
    { clerkId: 'user_dev_iqbal', label: 'Iqbal (capster)' },
    { clerkId: 'user_dev_sofian', label: 'Sofian (capster)' },
    { clerkId: 'user_dev_pending', label: 'Belum diundang (uninvited@example.com)' },
  ]

  // ---------- util ----------
  const $ = (sel, root) => (root || document).querySelector(sel)
  const app = () => document.getElementById('app')

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
  }
  function rupiah(n) {
    const v = Math.trunc(Number(n) || 0)
    const s = Math.abs(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
    return (v < 0 ? '-' : '') + 'Rp' + s
  }
  function fmtJakarta(iso) {
    if (!iso) return '-'
    const d = new Date(iso)
    if (isNaN(d.getTime())) return '-'
    const j = new Date(d.getTime() + 7 * 3600 * 1000)
    const bln = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
    const p = (x) => String(x).padStart(2, '0')
    return `${p(j.getUTCDate())} ${bln[j.getUTCMonth()]} ${j.getUTCFullYear()} ${p(j.getUTCHours())}:${p(j.getUTCMinutes())}`
  }
  function todayJakarta() {
    const j = new Date(Date.now() + 7 * 3600 * 1000)
    return j.toISOString().slice(0, 10)
  }
  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID()
    return 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2)
  }
  function setFlash(type, text) { state.flash = text ? { type, text } : null }

  // ---------- API ----------
  async function api(path, opts) {
    opts = opts || {}
    const headers = Object.assign({ 'content-type': 'application/json' }, opts.headers || {})
    if (state.token) headers['authorization'] = 'Bearer ' + state.token
    if (state.devUser) headers['x-dev-clerk-user'] = state.devUser
    let res
    try {
      res = await fetch('/api/v1' + path, {
        method: opts.method || 'GET',
        headers,
        body: opts.body ? JSON.stringify(opts.body) : undefined,
      })
    } catch (e) {
      const err = new Error('Tidak ada koneksi internet. Periksa jaringan lalu coba lagi.')
      err.code = 'OFFLINE'
      throw err
    }
    let data = null
    try { data = await res.json() } catch (e) { /* ignore */ }
    if (!res.ok) {
      const e = (data && data.error) || { code: 'ERROR', message: 'Permintaan gagal (' + res.status + ').' }
      const err = new Error(e.message || e.code)
      err.code = e.code
      err.status = res.status
      err.requestId = e.requestId
      throw err
    }
    return data
  }

  // ---------- auth ----------
  function frontendApiFromPk(pk) {
    try {
      const parts = pk.split('_')
      const tail = parts.slice(2).join('_')
      const decoded = atob(tail.replace(/-/g, '+').replace(/_/g, '/'))
      return decoded.split('$')[0]
    } catch (e) { return null }
  }

  async function initClerk() {
    const pk = state.cfg.clerkPublishableKey
    if (!pk) return
    const host = frontendApiFromPk(pk)
    if (!host) return
    await new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.async = true
      s.crossOrigin = 'anonymous'
      s.setAttribute('data-clerk-publishable-key', pk)
      s.src = 'https://' + host + '/.clerk.browser.js'
      s.onload = resolve
      s.onerror = () => reject(new Error('Gagal memuat Clerk'))
      document.head.appendChild(s)
    })
    state.clerk = window.Clerk
    await state.clerk.load()
    state.clerk.addListener(() => { refreshAuth().then(render) })
    await refreshAuth()
  }

  async function refreshAuth() {
    if (state.clerk) {
      try {
        if (state.clerk.user && state.clerk.session) {
          state.token = await state.clerk.session.getToken()
        } else {
          state.token = null
        }
      } catch (e) { state.token = null }
    }
    if (!state.token && !state.devUser) { state.me = null; return }
    try {
      state.me = await api('/me')
    } catch (e) {
      state.me = null
      if (e.code === 'ACCESS_PENDING' || e.code === 'ACCOUNT_DEACTIVATED') {
        state.pending = { email: (state.clerk && state.clerk.user && state.clerk.user.primaryEmailAddress && state.clerk.user.primaryEmailAddress.emailAddress) || null, message: e.message }
      }
    }
  }

  async function signOut() {
    try { if (state.clerk && state.clerk.signOut) await state.clerk.signOut() } catch (e) {}
    state.token = null; state.devUser = null; state.me = null; state.pending = null
    localStorage.removeItem('barberops_dev_user')
    location.hash = '#/'
    render()
  }

  // ---------- shell ----------
  function primaryRole(me) {
    if (me.isFounder) return 'founder'
    if (me.ownedShopIds && me.ownedShopIds.length) return 'owner'
    return 'capster'
  }
  function roleLabel(me) {
    const r = primaryRole(me)
    return r === 'founder' ? 'Founder' : r === 'owner' ? 'Owner' : 'Capster'
  }
  function activeShop(me) {
    const ids = (me.ownedShopIds && me.ownedShopIds.length) ? me.ownedShopIds : (me.capsterShopIds && me.capsterShopIds.length ? me.capsterShopIds : [])
    const id = ids[0] || (me.shops && me.shops[0] && me.shops[0].id)
    return (me.shops || []).find((s) => s.id === id) || (me.shops && me.shops[0]) || null
  }

  const NAV = {
    founder: [
      ['#/f/overview', '◎', 'Ringkasan'],
      ['#/f/users', '◉', 'Pengguna'],
      ['#/f/shops', '▤', 'Toko'],
      ['#/f/audit', '⚑', 'Audit'],
      ['#/profile', '☺', 'Profil'],
    ],
    owner: [
      ['#/o/dashboard', '◎', 'Dashboard'],
      ['#/o/attendance', '◉', 'Kehadiran'],
      ['#/o/transactions', '▤', 'Transaksi'],
      ['#/o/reports', '▦', 'Laporan'],
      ['#/o/settings', '⚙', 'Toko'],
    ],
    capster: [
      ['#/c/home', '◎', 'Beranda'],
      ['#/c/attendance', '◉', 'Absensi'],
      ['#/c/service', '✂', 'Layanan'],
      ['#/c/commission', '▤', 'Komisi'],
      ['#/profile', '☺', 'Profil'],
    ],
  }

  function topbar(me) {
    return `
      <header class="topbar">
        <div class="brand">Barber<span>Ops</span></div>
        <div class="who">
          <div class="role">${esc(roleLabel(me))}</div>
          <div class="email">${esc(me.user.email)}</div>
        </div>
      </header>`
  }

  function tabbar(me, route) {
    const role = primaryRole(me)
    const tabs = NAV[role].map(([href, ic, label]) => {
      const active = route.startsWith(href) || (href === '#/profile' && route === '#/profile')
      return `<a class="tab ${active ? 'active' : ''}" href="${href}"><span class="ic">${ic}</span>${esc(label)}</a>`
    }).join('')
    return `<nav class="tabbar" aria-label="Navigasi utama">${tabs}</nav>`
  }

  function flashHtml() {
    if (!state.flash) return ''
    return `<div class="notice ${state.flash.type}" role="status">${esc(state.flash.text)}</div>`
  }

  function pageShell(me, route, inner) {
    return `<div class="shell">
      ${topbar(me)}
      <main class="page">${flashHtml()}${inner}</main>
      ${tabbar(me, route)}
    </div>`
  }

  // ---------- screens: unauthenticated ----------
  function signInScreen() {
    const hasClerk = !!(state.cfg && state.cfg.clerkPublishableKey)
    if (hasClerk) {
      return `<div class="shell">
        <header class="topbar"><div class="brand">Barber<span>Ops</span></div></header>
        <main class="page">
          <div class="card">
            <h1 class="page-title">Masuk ke BarberOps</h1>
            <p class="small muted" style="margin-top:6px">Buny Barber Shop — gunakan akun Google yang sudah diundang oleh Owner/Founder.</p>
            <div id="clerk-signin" style="margin-top:12px"></div>
          </div>
          <p class="small muted" style="text-align:center">Role dan akses tidak dipilih sendiri. Akun yang belum diundang akan melihat halaman menunggu persetujuan.</p>
        </main>
      </div>`
    }
    if (state.cfg && state.cfg.devAuth) {
      return `<div class="shell">
        <header class="topbar"><div class="brand">Barber<span>Ops</span></div></header>
        <main class="page">
          <div class="notice warn"><b>Mode pengembangan.</b> Clerk belum dikonfigurasi. Pilih identitas uji (hanya untuk lokal/uji, bukan produksi).</div>
          <div class="card">
            <h2>Pilih pengguna (dev)</h2>
            <div class="stack">
              ${DEV_USERS.map((u) => `<button class="btn block" data-dev-user="${esc(u.clerkId)}">${esc(u.label)}</button>`).join('')}
            </div>
          </div>
        </main>
      </div>`
    }
    return `<div class="shell">
      <header class="topbar"><div class="brand">Barber<span>Ops</span></div></header>
      <main class="page">
        <div class="notice err"><b>Autentikasi belum dikonfigurasi.</b> Founder perlu mengatur kredensial Clerk (lihat panduan deployment).</div>
      </main>
    </div>`
  }

  function pendingScreen() {
    const p = state.pending || {}
    return `<div class="shell">
      <header class="topbar"><div class="brand">Barber<span>Ops</span></div></header>
      <main class="page">
        <div class="card">
          <h1 class="page-title">Akses menunggu persetujuan</h1>
          <p class="small muted" style="margin-top:8px">${esc(p.message || 'Akun Anda belum diundang atau belum disetujui.')}</p>
          ${p.email ? `<p class="small">Email: <b>${esc(p.email)}</b></p>` : ''}
          <p class="small muted">Hubungi Owner atau Founder untuk didaftarkan. Jika salah akun, keluar lalu masuk dengan akun yang benar.</p>
          <div style="margin-top:12px"><button class="btn danger block" id="btn-logout">Keluar</button></div>
        </div>
      </main>
    </div>`
  }

  // ---------- capability helpers ----------
  function canRecordCapster(me) {
    const shop = activeShop(me)
    return !!(shop && shop.allowCapsterRecord)
  }

  // ---------- screens: capster ----------
  function capsterHome(me) {
    const shop = activeShop(me)
    return `<h1 class="page-title">Halo, ${esc(me.user.displayName || me.user.email.split('@')[0])}</h1>
      <p class="page-sub">${shop ? esc(shop.name) : ''}</p>
      <div id="home-live"><div class="card"><div class="spinner"></div></div></div>
      <div class="grid2">
        <a class="btn primary" href="#/c/attendance">Absensi</a>
        <a class="btn" href="#/c/commission">Komisi saya</a>
      </div>
      ${canRecordCapster(me) ? '<a class="btn block" href="#/c/service">✂ Catat layanan</a>' : '<div class="notice info">Pencatatan layanan oleh capster belum diizinkan Owner. Owner yang mencatat layanan.</div>'}`
  }

  function capsterAttendanceScreen() {
    return `<h1 class="page-title">Absensi</h1>
      <p class="page-sub">Check-in / check-out dengan selfie kamera dan lokasi GPS.</p>
      <div id="att-live"><div class="card"><div class="spinner"></div></div></div>
      <div class="card tight">
        <h2>Permintaan izin</h2>
        <p class="small muted">BarberOps akan meminta <b>kamera</b> (untuk selfie) dan <b>lokasi</b> (untuk metadata GPS). Data hanya dipakai untuk bukti kehadiran dan dibatasi hanya Owner/Founder. Tidak ada pelacakan lokasi berkelanjutan.</p>
      </div>
      <div id="att-camera"></div>`
  }

  function capsterServiceScreen(me) {
    return `<h1 class="page-title">Catat layanan</h1>
      <p class="page-sub">Satu potongan selesai Rp13.000 → capster Rp7.500, toko Rp5.500.</p>
      <div id="svc-live"></div>`
  }

  function capsterCommissionScreen() {
    return `<h1 class="page-title">Komisi saya</h1>
      <p class="page-sub">Riwayat layanan selesai dan bagian capster Anda.</p>
      <div id="comm-live"><div class="card"><div class="spinner"></div></div></div>`
  }

  // ---------- screens: owner ----------
  function ownerDashboard() {
    return `<h1 class="page-title">Dashboard</h1>
      <p class="page-sub" id="dash-date"></p>
      <div id="owner-dash"><div class="card"><div class="spinner"></div></div></div>
      <div class="grid2">
        <a class="btn" href="#/o/attendance">Kehadiran</a>
        <a class="btn" href="#/o/reports">Laporan</a>
      </div>`
  }
  function ownerAttendanceScreen() {
    return `<h1 class="page-title">Kehadiran</h1>
      <p class="page-sub">Tinjau absensi. Bukti foto hanya untuk Owner/Founder dan tercatat di audit.</p>
      <div id="owner-att"><div class="card"><div class="spinner"></div></div></div>`
  }
  function ownerTransactionsScreen() {
    return `<h1 class="page-title">Transaksi</h1>
      <p class="page-sub">Catat layanan selesai. Void butuh alasan dan tercatat di audit.</p>
      <div id="owner-tx"><div class="card"><div class="spinner"></div></div></div>`
  }
  function ownerReportsScreen() {
    return `<h1 class="page-title">Laporan</h1>
      <p class="page-sub">Harian & mingguan (Senin–Minggu), zona Asia/Jakarta.</p>
      <div id="owner-reports"></div>`
  }
  function ownerSettingsScreen() {
    return `<h1 class="page-title">Pengaturan toko</h1>
      <p class="page-sub">Roster capster, izin pencatatan, retensi bukti. Geofence tetap nonaktif sampai koordinat diverifikasi.</p>
      <div id="owner-settings"><div class="card"><div class="spinner"></div></div></div>`
  }

  // ---------- screens: founder ----------
  function founderOverview() {
    return `<h1 class="page-title">System overview</h1>
      <p class="page-sub">Cakupan global BarberOps.</p>
      <div id="f-overview"><div class="card"><div class="spinner"></div></div></div>`
  }
  function founderUsersScreen() {
    return `<h1 class="page-title">Pengguna & role</h1>
      <p class="page-sub">Grant/revoke role (Founder saja), tercatat di audit.</p>
      <div id="f-users"><div class="card"><div class="spinner"></div></div></div>`
  }
  function founderShopsScreen() {
    return `<h1 class="page-title">Toko</h1>
      <p class="page-sub">Konfigurasi geofence hanya aktif setelah koordinat diverifikasi.</p>
      <div id="f-shops"><div class="card"><div class="spinner"></div></div></div>`
  }
  function founderAuditScreen() {
    return `<h1 class="page-title">Audit & security</h1>
      <p class="page-sub">Perubahan role, absensi, void, pengaturan, dan akses bukti.</p>
      <div id="f-audit"><div class="card"><div class="spinner"></div></div></div>`
  }

  function profileScreen(me) {
    const shop = activeShop(me)
    return `<h1 class="page-title">Profil</h1>
      <div class="card">
        <div class="kv"><span class="k">Email Google</span><span class="v">${esc(me.user.email)}</span></div>
        <div class="divider"></div>
        <div class="kv"><span class="k">Nama</span><span class="v">${esc(me.user.displayName || '-')}</span></div>
        <div class="divider"></div>
        <div class="kv"><span class="k">Role aktif</span><span class="v">${esc(roleLabel(me))}</span></div>
        <div class="divider"></div>
        <div class="kv"><span class="k">Role (detail)</span><span class="v">${esc((me.roles || []).map((r) => r.role).join(', ') || '-')}</span></div>
        <div class="divider"></div>
        <div class="kv"><span class="k">Toko</span><span class="v">${esc(shop ? shop.name : '-')}</span></div>
      </div>
      <div class="notice warn">Pastikan email di atas benar. Akun Founder dan akun Capster pendiri adalah dua akun Google terpisah.</div>
      <div class="card">
        <h2>Privasi</h2>
        <p class="small muted">Data yang dikumpulkan: identitas akun (email), selfie absensi, koordinat & akurasi GPS, waktu, catatan kehadiran, dan transaksi layanan/komisi. Dipakai untuk absensi, pembagian hasil, dan audit. Penyimpanan: Cloudflare (D1, R2 privat) dan Clerk untuk autentikasi. Masa retensi bukti foto diatur Owner/Founder. Permintaan koreksi/penghapusan melalui Owner/Founder.</p>
      </div>
      <button class="btn danger block" id="btn-logout">Keluar</button>`
  }

  // ---------- router ----------
  function route() { return (location.hash || '#/').replace(/^#/, '') || '/' }

  function resolveRoute(me) {
    const r = route()
    const role = primaryRole(me)
    if (r === '/' || r === '') {
      location.hash = role === 'founder' ? '#/f/overview' : role === 'owner' ? '#/o/dashboard' : '#/c/home'
      return
    }
    if (r.startsWith('#/')) return
  }

  function render() {
    const el = app()
    if (!state.cfg) { el.innerHTML = '<div class="boot"><div class="boot-mark">BarberOps</div><p class="muted">Memuat…</p></div>'; return }
    if (state.pending && !state.me) { el.innerHTML = pendingScreen(); bindLogout(); return }
    if (!state.me) {
      el.innerHTML = signInScreen()
      bindLogout()
      bindDevUsers()
      mountClerkSignIn()
      return
    }
    const me = state.me
    const r = route()
    if (r === '/' || r === '') { resolveRoute(me); return }
    let inner = ''

    // role-guarded routing
    const role = primaryRole(me)
    if (r.startsWith('/c/') && role !== 'capster') { location.hash = role === 'owner' ? '#/o/dashboard' : '#/f/overview'; return }
    if (r.startsWith('/o/') && role !== 'owner' && !me.isFounder) { location.hash = '#/c/home'; return }

    if (r === '/profile') inner = profileScreen(me)
    else if (r === '/c/home') inner = capsterHome(me)
    else if (r === '/c/attendance') inner = capsterAttendanceScreen()
    else if (r === '/c/service') inner = capsterServiceScreen(me)
    else if (r === '/c/commission') inner = capsterCommissionScreen()
    else if (r === '/o/dashboard') inner = ownerDashboard()
    else if (r === '/o/attendance') inner = ownerAttendanceScreen()
    else if (r === '/o/transactions') inner = ownerTransactionsScreen()
    else if (r === '/o/reports') inner = ownerReportsScreen()
    else if (r === '/o/settings') inner = ownerSettingsScreen()
    else if (r === '/f/overview') inner = founderOverview()
    else if (r === '/f/users') inner = founderUsersScreen()
    else if (r === '/f/shops') inner = founderShopsScreen()
    else if (r === '/f/audit') inner = founderAuditScreen()
    else inner = `<div class="card"><div class="empty">Halaman tidak ditemukan.</div></div>`

    el.innerHTML = pageShell(me, r, inner)
    bindLogout()
    onScreenMounted(r, me)
  }

  // ---------- binders ----------
  function bindLogout() {
    const b = $('#btn-logout')
    if (b) b.addEventListener('click', () => signOut())
  }
  function bindDevUsers() {
    document.querySelectorAll('[data-dev-user]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        state.devUser = btn.getAttribute('data-dev-user')
        localStorage.setItem('barberops_dev_user', state.devUser)
        state.pending = null
        await refreshAuth()
        render()
      })
    })
  }
  let clerkMounted = false
  function mountClerkSignIn() {
    if (!state.clerk || clerkMounted) return
    const box = document.getElementById('clerk-signin')
    if (!box) return
    try {
      state.clerk.mountSignIn(box)
      clerkMounted = true
    } catch (e) {
      box.innerHTML = '<div class="notice err">Gagal memuat formulir masuk. Muat ulang halaman.</div>'
    }
  }

  // ---------- screen logic ----------
  async function onScreenMounted(r, me) {
    try {
      if (r === '/c/home') await loadCapsterHome(me)
      else if (r === '/c/attendance') await loadCapsterAttendance(me)
      else if (r === '/c/service') await loadCapsterService(me)
      else if (r === '/c/commission') await loadCommission()
      else if (r === '/o/dashboard') await loadOwnerDashboard(me)
      else if (r === '/o/attendance') await loadOwnerAttendance(me)
      else if (r === '/o/transactions') await loadOwnerTransactions(me)
      else if (r === '/o/reports') await loadOwnerReports(me)
      else if (r === '/o/settings') await loadOwnerSettings(me)
      else if (r === '/f/overview') await loadFounderOverview(me)
      else if (r === '/f/users') await loadFounderUsers(me)
      else if (r === '/f/shops') await loadFounderShops(me)
      else if (r === '/f/audit') await loadFounderAudit(me)
    } catch (e) {
      handleScreenError(e)
    }
  }
  function handleScreenError(e) {
    if (e && (e.code === 'ACCESS_PENDING' || e.code === 'ACCOUNT_DEACTIVATED')) { refreshAuth().then(render); return }
    if (e && e.code === 'SESSION_EXPIRED') { setFlash('err', 'Sesi berakhir. Silakan masuk lagi.'); signOut(); return }
    setFlash('err', (e && e.message) || 'Terjadi kesalahan.')
    render()
  }

  // ----- capster: home -----
  async function loadCapsterHome(me) {
    const box = document.getElementById('home-live')
    try {
      const [att, svc] = await Promise.all([api('/attendance/mine'), api('/services/mine')])
      const list = att.attendance || []
      const open = list.find((a) => !a.checkOutAt && a.status !== 'failed')
      const today = todayJakarta()
      const todayShift = list.find((a) => a.checkInAt && (a.checkInAt.slice(0, 10) === today || a.createdAt.slice(0, 10) === today))
      const sum = svc.summary || { count: 0, capster: 0 }
      box.innerHTML = `
        <div class="card">
          <div class="row">
            <div>
              <div class="k small muted">Status shift</div>
              <div class="t" style="font-size:18px;font-weight:800">${open ? 'Sedang bekerja' : (todayShift ? 'Sudah check-out' : 'Belum check-in')}</div>
            </div>
            ${open ? '<span class="badge ok">Aktif</span>' : '<span class="badge neutral">Tidak aktif</span>'}
          </div>
          ${open ? `<div class="small muted" style="margin-top:6px">Check-in: ${esc(fmtJakarta(open.checkInAt))} ${open.status === 'needs_review' ? '• <span class="badge warn">Perlu review</span>' : ''}</div>` : ''}
          <div style="margin-top:12px">
            ${open ? '<button class="btn dark block" id="btn-checkout">Check-out sekarang</button>' : '<a class="btn primary block" href="#/c/attendance">Check-in sekarang</a>'}
          </div>
        </div>
        <div class="grid2">
          <div class="stat"><div class="k">Potongan selesai</div><div class="v">${sum.count}</div></div>
          <div class="stat"><div class="k">Komisi saya</div><div class="v">${rupiah(sum.capster)}</div></div>
        </div>`
      const co = document.getElementById('btn-checkout')
      if (co) co.addEventListener('click', async () => {
        co.disabled = true; co.textContent = 'Memproses…'
        try { await api('/attendance/check-out', { method: 'POST', body: {} }); setFlash('ok', 'Check-out berhasil.'); render() }
        catch (e) { setFlash('err', e.message); render() }
      })
    } catch (e) { box.innerHTML = `<div class="notice err">${esc(e.message)}</div>` }
  }

  // ----- capster: attendance -----
  let camStream = null
  let pendingIdem = null
  let capturedImage = null
  let lastGeo = null

  function stopCam() {
    if (camStream) { camStream.getTracks().forEach((t) => t.stop()); camStream = null }
  }

  async function loadCapsterAttendance(me) {
    if (!pendingIdem) pendingIdem = uuid()
    const live = document.getElementById('att-live')
    const camBox = document.getElementById('att-camera')
    const shop = activeShop(me)

    const mine = await api('/attendance/mine')
    const list = mine.attendance || []
    const open = list.find((a) => !a.checkOutAt && a.status !== 'failed')

    live.innerHTML = open
      ? `<div class="card">
          <div class="row"><div><div class="small muted">Shift aktif dimulai</div><div class="t">${esc(fmtJakarta(open.checkInAt))}</div></div><span class="badge ${open.status === 'accepted' ? 'ok' : 'warn'}">${esc(open.status)}</span></div>
          ${open.reviewReason ? `<div class="small muted" style="margin-top:6px">Catatan: ${esc(open.reviewReason)}</div>` : ''}
          <div style="margin-top:12px"><button class="btn dark block" id="btn-checkout2">Check-out sekarang</button></div>
        </div>`
      : `<div class="card">
          <div class="row"><div><div class="small muted">Status</div><div class="t">Belum check-in</div></div><span class="badge neutral">Siap</span></div>
          <p class="small muted" style="margin-top:8px">Ambil selfie langsung dari kamera (bukan galeri) dan izinkan lokasi. Server mencatat waktu resmi.</p>
          <button class="btn primary block" id="btn-start-checkin" style="margin-top:8px">Mulai check-in</button>
        </div>`

    const co2 = document.getElementById('btn-checkout2')
    if (co2) co2.addEventListener('click', async () => {
      co2.disabled = true
      try { await api('/attendance/check-out', { method: 'POST', body: {} }); setFlash('ok', 'Check-out berhasil.'); pendingIdem = uuid(); render() }
      catch (e) { setFlash('err', e.message); render() }
    })

    const start = document.getElementById('btn-start-checkin')
    if (start) start.addEventListener('click', () => startCheckinFlow(shop, camBox))

    // history
    const hist = list.slice(0, 10).map((a) => `
      <div class="item">
        <div>
          <div class="t">${esc(fmtJakarta(a.checkInAt))}${a.checkOutAt ? ' → ' + esc(fmtJakarta(a.checkOutAt)) : ''}</div>
          <div class="d">${a.gpsAccuracyM != null ? 'GPS ±' + Math.round(a.gpsAccuracyM) + ' m' : 'GPS tidak tersedia'}${a.reviewReason ? ' • ' + esc(a.reviewReason) : ''}</div>
        </div>
        <span class="badge ${a.status === 'accepted' ? 'ok' : a.status === 'needs_review' ? 'warn' : 'err'}">${esc(a.status)}</span>
      </div>`).join('') || '<div class="empty">Belum ada riwayat absensi.</div>'
    const histBox = document.createElement('div')
    histBox.className = 'card'
    histBox.innerHTML = '<h2>Riwayat absensi</h2><div class="list">' + hist + '</div>'
    live.parentNode.querySelectorAll('.history-att').forEach((n) => n.remove())
    histBox.classList.add('history-att')
    live.parentNode.appendChild(histBox)
  }

  async function startCheckinFlow(shop, camBox) {
    if (!shop) { setFlash('err', 'Toko tidak ditemukan.'); render(); return }
    capturedImage = null; lastGeo = null
    camBox.innerHTML = `<div class="card">
        <h2>Langkah check-in</h2>
        <div id="geo-status" class="small muted">Meminta lokasi…</div>
        <div style="margin-top:10px" id="cam-area"></div>
        <div style="margin-top:10px" id="cam-actions"></div>
      </div>`

    // GPS
    const geoStatus = document.getElementById('geo-status')
    if (!navigator.geolocation) {
      geoStatus.innerHTML = '<span class="badge warn">GPS tidak didukung</span> Absensi akan masuk antrean review Owner.'
    } else {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          lastGeo = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }
          const gs = document.getElementById('geo-status')
          if (gs) gs.innerHTML = `<span class="badge ok">Lokasi didapat</span> Akurasi ±${Math.round(pos.coords.accuracy)} m`
        },
        (err) => {
          const gs = document.getElementById('geo-status')
          if (gs) gs.innerHTML = `<span class="badge warn">Lokasi ditolak/gagal</span> ${esc(err.message || '')} — absensi akan masuk antrean review Owner.`
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
      )
    }

    // Camera
    const camArea = document.getElementById('cam-area')
    const camActions = document.getElementById('cam-actions')
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      camArea.innerHTML = '<div class="notice err">Kamera tidak didukung browser ini. Gunakan Chrome Android terbaru lewat HTTPS.</div>'
      return
    }
    try {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 720 } }, audio: false })
      camArea.innerHTML = `<div class="cam-wrap"><video id="cam-video" autoplay playsinline muted></video></div>
        <div class="grid2" style="margin-top:8px">
          <button class="btn" id="btn-capture">Ambil selfie</button>
          <button class="btn primary" id="btn-submit-att" disabled>Kirim absensi</button>
        </div>`
      const video = document.getElementById('cam-video')
      video.srcObject = camStream
      document.getElementById('btn-capture').addEventListener('click', () => {
        const canvas = document.createElement('canvas')
        canvas.width = 640
        canvas.height = Math.round(640 * (video.videoHeight / video.videoWidth || 0.75))
        const ctx = canvas.getContext('2d')
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        capturedImage = canvas.toDataURL('image/jpeg', 0.8)
        camArea.innerHTML = `<div class="cam-wrap"><img alt="Selfie" src="${capturedImage}"></div>`
        document.getElementById('btn-submit-att').disabled = false
        document.getElementById('btn-capture') && (document.getElementById('btn-capture').textContent = 'Ambil ulang')
      })
      document.getElementById('btn-submit-att').addEventListener('click', async (ev) => {
        if (!capturedImage) return
        ev.target.disabled = true; ev.target.textContent = 'Mengirim…'
        try {
          const res = await api('/attendance/check-in', {
            method: 'POST',
            body: {
              shopId: shop.id,
              idempotencyKey: pendingIdem,
              imageDataUrl: capturedImage,
              gpsLat: lastGeo ? lastGeo.lat : null,
              gpsLng: lastGeo ? lastGeo.lng : null,
              gpsAccuracyM: lastGeo ? lastGeo.accuracy : null,
              clientCapturedAt: new Date().toISOString(),
            },
          })
          stopCam()
          const a = res.attendance
          setFlash(a.status === 'accepted' ? 'ok' : 'warn', a.status === 'accepted' ? 'Check-in berhasil (accepted).' : 'Check-in tersimpan, perlu review Owner: ' + (a.reviewReason || ''))
          pendingIdem = uuid()
          render()
        } catch (e) {
          ev.target.disabled = false; ev.target.textContent = 'Kirim absensi'
          if (e.code === 'ALREADY_CHECKED_IN') { setFlash('warn', e.message); pendingIdem = uuid(); render(); return }
          setFlash('err', e.message)
          render()
        }
      })
    } catch (err) {
      const name = err && err.name
      camArea.innerHTML = `<div class="notice ${name === 'NotAllowedError' ? 'warn' : 'err'}">
        <b>Kamera tidak dapat diakses.</b>
        ${name === 'NotAllowedError' ? 'Izin kamera ditolak. Buka pengaturan situs di Chrome → izinkan Kamera, lalu coba lagi.' : esc(err.message || 'Kamera gagal.')}
        <div style="margin-top:8px"><button class="btn sm" onclick="location.reload()">Coba lagi</button></div>
      </div>`
    }
  }

  // ----- capster: service entry -----
  async function loadCapsterService(me) {
    const box = document.getElementById('svc-live')
    if (!canRecordCapster(me)) {
      box.innerHTML = '<div class="notice info">Pencatatan layanan oleh capster belum diizinkan Owner.</div>'
      return
    }
    const shop = activeShop(me)
    box.innerHTML = `<div class="card">
      <h2>Catat potongan selesai</h2>
      <form id="svc-form" class="stack">
        <label class="field">Jumlah (quantity)
          <input type="number" id="svc-qty" min="1" max="20" value="1" inputmode="numeric" />
        </label>
        <div id="svc-preview" class="small muted"></div>
        <button class="btn primary block" type="submit">Catat layanan</button>
      </form>
    </div>`
    const qty = document.getElementById('svc-qty')
    const prev = document.getElementById('svc-preview')
    const updatePrev = () => {
      const q = Math.max(1, Math.min(20, Number(qty.value) || 1))
      prev.innerHTML = `Perkiraan: ${q} potong = <b>${rupiah(13000 * q)}</b> → capster <b>${rupiah(7500 * q)}</b>, toko <b>${rupiah(5500 * q)}</b>. Nilai final dihitung server.`
    }
    qty.addEventListener('input', updatePrev); updatePrev()
    const idem = uuid()
    document.getElementById('svc-form').addEventListener('submit', async (ev) => {
      ev.preventDefault()
      const btn = ev.target.querySelector('button[type=submit]')
      btn.disabled = true; btn.textContent = 'Menyimpan…'
      try {
        const res = await api('/services', { method: 'POST', body: { shopId: shop.id, quantity: Number(qty.value) || 1, idempotencyKey: idem } })
        setFlash('ok', `Tersimpan: ${res.service.quantity} potong, komisi ${rupiah(res.service.capsterTotalIdr)}.`)
        render()
      } catch (e) { setFlash('err', e.message); btn.disabled = false; btn.textContent = 'Catat layanan' }
    })
  }

  // ----- capster: commission -----
  async function loadCommission() {
    const box = document.getElementById('comm-live')
    const data = await api('/services/mine')
    const s = data.summary || {}
    const rows = (data.services || []).map((x) => `
      <div class="item">
        <div><div class="t">${x.quantity} potong • ${rupiah(x.capsterTotalIdr)}</div><div class="d">${esc(fmtJakarta(x.occurredAt))}</div></div>
        <span class="badge ok">Selesai</span>
      </div>`).join('') || '<div class="empty">Belum ada layanan tercatat.</div>'
    box.innerHTML = `
      <div class="grid2">
        <div class="stat"><div class="k">Total potong</div><div class="v">${s.count || 0}</div></div>
        <div class="stat"><div class="k">Komisi saya</div><div class="v">${rupiah(s.capster || 0)}</div></div>
      </div>
      <div class="card"><h2>Riwayat</h2><div class="list">${rows}</div></div>`
  }

  // ----- owner: dashboard -----
  async function loadOwnerDashboard(me) {
    const shop = activeShop(me)
    const box = document.getElementById('owner-dash')
    const dateEl = document.getElementById('dash-date')
    if (dateEl) dateEl.textContent = 'Toko: ' + (shop ? shop.name : '-') + ' • ' + todayJakarta() + ' (Asia/Jakarta)'
    if (!shop) { box.innerHTML = '<div class="notice warn">Belum ada toko yang ditugaskan ke akun ini.</div>'; return }
    const [rep, att] = await Promise.all([
      api('/shops/' + encodeURIComponent(shop.id) + '/reports/daily?date=' + todayJakarta()),
      api('/shops/' + encodeURIComponent(shop.id) + '/attendance?limit=50'),
    ])
    const t = rep.totals
    const needs = (att.attendance || []).filter((a) => a.status === 'needs_review' || !a.checkOutAt && a.status === 'needs_review')
    const openCount = (att.attendance || []).filter((a) => !a.checkOutAt && a.status !== 'failed').length
    box.innerHTML = `
      <div class="grid2">
        <div class="stat"><div class="k">Omzet hari ini</div><div class="v">${esc(t.grossFormatted)}</div><div class="s">${t.count} potong</div></div>
        <div class="stat"><div class="k">Perlu review</div><div class="v">${needs.length}</div><div class="s">${openCount} shift aktif</div></div>
      </div>
      <div class="card">
        <h2>Pembagian hari ini ${rep.reconciled ? '<span class="badge ok">Cocok</span>' : '<span class="badge err">Tidak cocok</span>'}</h2>
        <div class="kv"><span class="k">Bagian capster</span><span class="v">${esc(t.capsterFormatted)}</span></div>
        <div class="kv"><span class="k">Bagian toko</span><span class="v">${esc(t.shopFormatted)}</span></div>
        <div class="divider"></div>
        <div class="kv"><span class="k">Total omzet</span><span class="v">${esc(t.grossFormatted)}</span></div>
      </div>
      <div class="card">
        <h2>Per capster hari ini</h2>
        <div class="list">${(rep.perCapster || []).map((c) => `
          <div class="item"><div><div class="t">${esc(c.name)}</div><div class="d">${c.count} potong</div></div><div style="text-align:right"><div class="t">${esc(c.capsterFormatted)}</div><div class="d">capster</div></div></div>`).join('') || '<div class="empty">Belum ada transaksi hari ini.</div>'}</div>
      </div>`
  }

  // ----- owner: attendance review -----
  async function loadOwnerAttendance(me) {
    const shop = activeShop(me)
    const box = document.getElementById('owner-att')
    if (!shop) { box.innerHTML = '<div class="notice warn">Belum ada toko.</div>'; return }
    const data = await api('/shops/' + encodeURIComponent(shop.id) + '/attendance?limit=80')
    const rows = (data.attendance || []).map((a) => `
      <div class="card tight">
        <div class="row">
          <div>
            <div class="t">${esc(a.userName || a.userEmail || a.userId)}</div>
            <div class="d">${esc(fmtJakarta(a.checkInAt))}${a.checkOutAt ? ' → ' + esc(fmtJakarta(a.checkOutAt)) : ' (aktif)'}</div>
            <div class="d">${a.gpsAccuracyM != null ? 'GPS ±' + Math.round(a.gpsAccuracyM) + ' m' : 'GPS tidak tersedia'} • ${esc(a.geofenceResult || 'disabled')}</div>
            ${a.reviewReason ? `<div class="d">Catatan: ${esc(a.reviewReason)}</div>` : ''}
          </div>
          <span class="badge ${a.status === 'accepted' ? 'ok' : a.status === 'needs_review' ? 'warn' : 'err'}">${esc(a.status)}</span>
        </div>
        <div class="row wrap" style="margin-top:8px">
          ${a.hasEvidence ? `<button class="btn sm" data-evidence="${esc(a.id)}">Lihat bukti</button>` : ''}
          <button class="btn sm" data-review="${esc(a.id)}" data-decision="accepted">Terima</button>
          <button class="btn sm" data-review="${esc(a.id)}" data-decision="needs_review">Tandai review</button>
        </div>
      </div>`).join('') || '<div class="empty">Belum ada absensi.</div>'
    box.innerHTML = '<div class="stack">' + rows + '</div>'

    box.querySelectorAll('[data-evidence]').forEach((b) => b.addEventListener('click', async () => {
      const id = b.getAttribute('data-evidence')
      try {
        const res = await fetch('/api/v1/attendance/' + encodeURIComponent(id) + '/evidence', { headers: { authorization: 'Bearer ' + state.token, 'x-dev-clerk-user': state.devUser || '' } })
        if (!res.ok) throw new Error('Bukti tidak dapat dimuat.')
        const blob = await res.blob()
        const url = URL.createObjectURL(blob)
        const w = window.open(url, '_blank')
        if (!w) setFlash('warn', 'Popup diblokir. Izinkan popup untuk melihat bukti.')
      } catch (e) { alert(e.message) }
    }))
    box.querySelectorAll('[data-review]').forEach((b) => b.addEventListener('click', async () => {
      const id = b.getAttribute('data-review')
      const decision = b.getAttribute('data-decision')
      const reason = prompt(decision === 'accepted' ? 'Alasan menerima absensi ini:' : 'Alasan menandai perlu review:')
      if (!reason || !reason.trim()) return
      try { await api('/attendance/' + encodeURIComponent(id) + '/review', { method: 'POST', body: { decision, reason: reason.trim() } }); setFlash('ok', 'Review tersimpan.'); render() }
      catch (e) { setFlash('err', e.message); render() }
    }))
  }

  // ----- owner: transactions -----
  async function loadOwnerTransactions(me) {
    const shop = activeShop(me)
    const box = document.getElementById('owner-tx')
    if (!shop) { box.innerHTML = '<div class="notice warn">Belum ada toko.</div>'; return }
    const [data, members] = await Promise.all([
      api('/shops/' + encodeURIComponent(shop.id) + '/services?limit=100'),
      api('/shops/' + encodeURIComponent(shop.id) + '/members'),
    ])
    const capsters = (members.members || []).filter((m) => (m.roles || []).includes('capster'))
    const opts = capsters.map((c) => `<option value="${esc(c.id)}">${esc(c.name || c.email)}</option>`).join('')
    const rows = (data.services || []).map((s) => `
      <div class="item">
        <div><div class="t">${esc(s.capsterName || s.capsterUserId)} • ${s.quantity} potong</div>
          <div class="d">${esc(fmtJakarta(s.occurredAt))} • ${rupiah(s.grossIdr)} (capster ${rupiah(s.capsterTotalIdr)} / toko ${rupiah(s.shopTotalIdr)})</div>
          ${s.status === 'voided' ? `<div class="d">VOID: ${esc(s.voidReason || '')}</div>` : ''}</div>
        <div style="text-align:right">${s.status === 'completed' ? `<span class="badge ok">Selesai</span><div style="margin-top:6px"><button class="btn sm danger" data-void="${esc(s.id)}">Void</button></div>` : '<span class="badge err">Void</span>'}</div>
      </div>`).join('') || '<div class="empty">Belum ada transaksi.</div>'
    box.innerHTML = `
      <div class="card">
        <h2>Catat layanan selesai</h2>
        <form id="owner-svc" class="stack">
          <label class="field">Capster
            <select id="os-capster">${opts || '<option value="">(tidak ada capster aktif)</option>'}</select>
          </label>
          <label class="field">Jumlah potong
            <input type="number" id="os-qty" min="1" max="20" value="1" inputmode="numeric" />
          </label>
          <button class="btn primary block" type="submit">Simpan transaksi</button>
        </form>
      </div>
      <div class="card"><h2>Ledger terbaru</h2><div class="list">${rows}</div></div>`
    const idem = uuid()
    document.getElementById('owner-svc').addEventListener('submit', async (ev) => {
      ev.preventDefault()
      const capsterUserId = document.getElementById('os-capster').value
      if (!capsterUserId) { setFlash('err', 'Pilih capster.'); return }
      const btn = ev.target.querySelector('button[type=submit]'); btn.disabled = true
      try {
        const res = await api('/services', { method: 'POST', body: { shopId: shop.id, capsterUserId, quantity: Number(document.getElementById('os-qty').value) || 1, idempotencyKey: idem } })
        setFlash('ok', `Transaksi ${res.service.quantity} potong tersimpan (${rupiah(res.service.grossIdr)}).`)
        render()
      } catch (e) { setFlash('err', e.message); btn.disabled = false }
    })
    box.querySelectorAll('[data-void]').forEach((b) => b.addEventListener('click', async () => {
      const id = b.getAttribute('data-void')
      const reason = prompt('Alasan void transaksi (wajib):')
      if (!reason || !reason.trim()) return
      try { await api('/services/' + encodeURIComponent(id) + '/void', { method: 'POST', body: { reason: reason.trim() } }); setFlash('ok', 'Transaksi di-void.'); render() }
      catch (e) { setFlash('err', e.message); render() }
    }))
  }

  // ----- owner: reports -----
  async function loadOwnerReports(me) {
    const shop = activeShop(me)
    const box = document.getElementById('owner-reports')
    if (!shop) { box.innerHTML = '<div class="notice warn">Belum ada toko.</div>'; return }
    box.innerHTML = `
      <div class="card">
        <h2>Harian</h2>
        <label class="field">Tanggal (Asia/Jakarta)<input type="date" id="rep-date" value="${todayJakarta()}"></label>
        <div style="margin-top:10px"><button class="btn primary block" id="btn-rep-daily">Tampilkan harian</button></div>
        <div id="rep-daily-out" style="margin-top:10px"></div>
      </div>
      <div class="card">
        <h2>Mingguan (Senin–Minggu)</h2>
        <button class="btn block" id="btn-rep-weekly">Tampilkan minggu ini</button>
        <div id="rep-weekly-out" style="margin-top:10px"></div>
      </div>`
    const renderReport = (outId, rep) => {
      const el = document.getElementById(outId)
      const p = rep.period
      const label = p.type === 'daily' ? p.date : (p.startDate + ' s/d ' + p.endDate)
      el.innerHTML = `
        <div class="small muted">Periode: ${esc(label)} (${esc(p.timezone)})</div>
        <div class="grid2" style="margin-top:8px">
          <div class="stat"><div class="k">Omzet</div><div class="v">${esc(rep.totals.grossFormatted)}</div><div class="s">${rep.totals.count} potong</div></div>
          <div class="stat"><div class="k">Bagian toko</div><div class="v">${esc(rep.totals.shopFormatted)}</div><div class="s">capster ${esc(rep.totals.capsterFormatted)}</div></div>
        </div>
        <div style="margin-top:8px">${rep.reconciled ? '<span class="badge ok">Rekonsiliasi cocok</span>' : '<span class="badge err">Tidak cocok</span>'}</div>
        <div class="list" style="margin-top:8px">${(rep.perCapster || []).map((c) => `
          <div class="item"><div><div class="t">${esc(c.name)}</div><div class="d">${c.count} potong • ${esc(c.grossFormatted)}</div></div><div style="text-align:right"><div class="t">${esc(c.capsterFormatted)}</div><div class="d">capster</div></div></div>`).join('') || '<div class="empty">Tidak ada transaksi pada periode ini.</div>'}</div>`
    }
    document.getElementById('btn-rep-daily').addEventListener('click', async () => {
      const d = document.getElementById('rep-date').value || todayJakarta()
      try { renderReport('rep-daily-out', await api('/shops/' + encodeURIComponent(shop.id) + '/reports/daily?date=' + encodeURIComponent(d))) }
      catch (e) { setFlash('err', e.message); render() }
    })
    document.getElementById('btn-rep-weekly').addEventListener('click', async () => {
      try { renderReport('rep-weekly-out', await api('/shops/' + encodeURIComponent(shop.id) + '/reports/weekly?date=' + encodeURIComponent(todayJakarta()))) }
      catch (e) { setFlash('err', e.message); render() }
    })
    // Load daily by default
    try { renderReport('rep-daily-out', await api('/shops/' + encodeURIComponent(shop.id) + '/reports/daily?date=' + todayJakarta())) } catch (e) { /* ignore */ }
  }

  // ----- owner: settings + roster -----
  async function loadOwnerSettings(me) {
    const shop = activeShop(me)
    const box = document.getElementById('owner-settings')
    if (!shop) { box.innerHTML = '<div class="notice warn">Belum ada toko.</div>'; return }
    const [sres, members] = await Promise.all([
      api('/shops'), api('/shops/' + encodeURIComponent(shop.id) + '/members'),
    ])
    const s = (sres.shops || []).find((x) => x.id === shop.id) || shop
    const mrows = (members.members || []).map((m) => `
      <div class="item">
        <div><div class="t">${esc(m.name || m.email)}</div><div class="d">${esc(m.email)} • ${esc((m.roles || []).join(', ') || 'tanpa role')}</div></div>
        <span class="badge ${m.membershipStatus === 'active' ? 'ok' : 'neutral'}">${esc(m.membershipStatus)}</span>
      </div>`).join('') || '<div class="empty">Belum ada anggota.</div>'
    box.innerHTML = `
      <div class="card">
        <h2>${esc(s.name)}</h2>
        <div class="kv"><span class="k">Geofence</span><span class="v">${s.geofenceEnabled ? 'Aktif' : 'Nonaktif (belum diverifikasi)'}</span></div>
        <div class="kv"><span class="k">Izin capster mencatat layanan</span><span class="v">${s.allowCapsterRecord ? 'Diizinkan' : 'Tidak'}</span></div>
        <div class="kv"><span class="k">Retensi bukti</span><span class="v">${s.evidenceRetentionDays} hari</span></div>
        <div class="row" style="margin-top:10px">
          <button class="btn sm" id="btn-toggle-allow">${s.allowCapsterRecord ? 'Cabut izin catat capster' : 'Izinkan capster mencatat'}</button>
        </div>
      </div>
      <div class="card"><h2>Roster</h2><div class="list">${mrows}</div></div>`
    document.getElementById('btn-toggle-allow').addEventListener('click', async () => {
      try { await api('/shops/' + encodeURIComponent(shop.id) + '/settings', { method: 'PATCH', body: { allowCapsterRecord: !s.allowCapsterRecord } }); setFlash('ok', 'Pengaturan disimpan.'); render() }
      catch (e) { setFlash('err', e.message); render() }
    })
  }

  // ----- founder -----
  async function loadFounderOverview(me) {
    const box = document.getElementById('f-overview')
    const [shops, users] = await Promise.all([api('/shops'), api('/admin/users')])
    const shop = (shops.shops || [])[0]
    let dash = null
    if (shop) { try { dash = await api('/shops/' + encodeURIComponent(shop.id) + '/reports/daily?date=' + todayJakarta()) } catch (e) {} }
    box.innerHTML = `
      <div class="grid3">
        <div class="stat"><div class="k">Toko</div><div class="v">${(shops.shops || []).length}</div></div>
        <div class="stat"><div class="k">Pengguna</div><div class="v">${(users.users || []).length}</div></div>
        <div class="stat"><div class="k">Potong hari ini</div><div class="v">${dash ? dash.totals.count : 0}</div></div>
      </div>
      ${dash ? `<div class="card"><h2>Omzet hari ini</h2><div class="kv"><span class="k">Total</span><span class="v">${esc(dash.totals.grossFormatted)}</span></div><div class="kv"><span class="k">Capster</span><span class="v">${esc(dash.totals.capsterFormatted)}</span></div><div class="kv"><span class="k">Toko</span><span class="v">${esc(dash.totals.shopFormatted)}</span></div></div>` : ''}
      <div class="notice info">Founder bersifat global dan tetap diaudit. Akun Founder dan akun Capster pendiri dipisah.</div>`
  }

  async function loadFounderUsers(me) {
    const box = document.getElementById('f-users')
    const [users, shops] = await Promise.all([api('/admin/users'), api('/shops')])
    const shopOpts = (shops.shops || []).map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')
    const rows = (users.users || []).map((u) => `
      <div class="item">
        <div><div class="t">${esc(u.name || u.email)}</div><div class="d">${esc(u.email)} • ${u.linked ? 'terhubung Clerk' : 'belum login'} • ${u.status}</div>
        <div class="d">Role: ${esc((u.roles || []).map((r) => r.role + (r.shopId ? '' : ' (global)')).join(', ') || '-')}</div></div>
      </div>`).join('') || '<div class="empty">Belum ada pengguna.</div>'
    box.innerHTML = `
      <div class="card"><h2>Pengguna</h2><div class="list">${rows}</div></div>
      <div class="card">
        <h2>Grant role</h2>
        <form id="f-role-form" class="stack">
          <label class="field">Email Google<input type="email" id="fr-email" required placeholder="nama@gmail.com"></label>
          <label class="field">Role
            <select id="fr-role">
              <option value="capster">capster</option>
              <option value="owner">owner</option>
              <option value="founder">founder (global)</option>
            </select>
          </label>
          <label class="field">Toko (untuk capster/owner)
            <select id="fr-shop">${shopOpts}</select>
          </label>
          <label class="field">Alasan (wajib)<input type="text" id="fr-reason" required></label>
          <button class="btn primary block" type="submit">Grant role</button>
        </form>
      </div>`
    document.getElementById('f-role-form').addEventListener('submit', async (ev) => {
      ev.preventDefault()
      const role = document.getElementById('fr-role').value
      const body = { email: document.getElementById('fr-email').value.trim(), role, reason: document.getElementById('fr-reason').value.trim(), action: 'grant' }
      if (role !== 'founder') body.shopId = document.getElementById('fr-shop').value
      try { await api('/admin/roles', { method: 'POST', body }); setFlash('ok', 'Role diberikan.'); render() }
      catch (e) { setFlash('err', e.message); render() }
    })
  }

  async function loadFounderShops(me) {
    const box = document.getElementById('f-shops')
    const shops = await api('/shops')
    box.innerHTML = (shops.shops || []).map((s) => `
      <div class="card">
        <h2>${esc(s.name)}</h2>
        <div class="kv"><span class="k">ID</span><span class="v">${esc(s.id)}</span></div>
        <div class="kv"><span class="k">Geofence</span><span class="v">${s.geofenceEnabled ? 'Aktif' : 'Nonaktif'}</span></div>
        <div class="kv"><span class="k">Izin capster catat</span><span class="v">${s.allowCapsterRecord ? 'Ya' : 'Tidak'}</span></div>
        <div class="kv"><span class="k">Retensi bukti</span><span class="v">${s.evidenceRetentionDays} hari</span></div>
      </div>`).join('') || '<div class="empty">Belum ada toko.</div>'
  }

  async function loadFounderAudit(me) {
    const box = document.getElementById('f-audit')
    const data = await api('/admin/audit?limit=100')
    const rows = (data.logs || []).map((l) => `
      <div class="item"><div><div class="t">${esc(l.action)}</div><div class="d">${esc(fmtJakarta(l.createdAt))} • ${esc(l.entityType)}${l.reason ? ' • ' + esc(l.reason) : ''}</div></div></div>`).join('') || '<div class="empty">Belum ada audit.</div>'
    box.innerHTML = '<div class="card"><div class="list">' + rows + '</div></div>'
  }

  // ---------- boot ----------
  async function boot() {
    try {
      state.cfg = await (await fetch('/api/v1/public-config')).json()
    } catch (e) {
      app().innerHTML = '<div class="boot"><div class="boot-mark">BarberOps</div><p class="muted">Gagal memuat konfigurasi.</p></div>'
      return
    }
    // restore dev user
    const du = localStorage.getItem('barberops_dev_user')
    if (du && state.cfg.devAuth) state.devUser = du
    if (state.cfg.clerkPublishableKey) {
      try { await initClerk() } catch (e) { console.error(e) }
    }
    if (!state.clerk) await refreshAuth()
    window.addEventListener('hashchange', () => { state.flash = null; render() })
    render()
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot)
  else boot()
})()
