const STORAGE_KEYS = {
  SESSION: 'cvp_session_v1',
  DATA: 'cvp_pharmacies_v1',
};

const SESSION_DAYS = 30;

// داده‌های نمونه (در نسخه نهایی از سرور / Firebase مدیر خوانده می‌شود)
const DEFAULT_PHARMACIES = [
  {
    id: 'p1',
    name: 'داروخانه سلامت',
    address: 'تهران، خیابان ولیعصر، پلاک ۵۲۳',
    phone: '021-12345678',
    founder: 'دکتر احمدی',
    orderManager: 'مهندس رضایی',
    customerName: 'آقای محمد رضایی',
    customerRole: 'مدیر خرید',
    customerAddress: 'تهران، خیابان انقلاب',
    customerPhone: '09123456789',
    requestedItems: 'مکمل‌های ویتامینی',
    suggestedProducts: 'محصولات جدید',
    paymentTerms: 'نقدی',
    negotiationResult: 'توافق نهایی',
    followUpStatus: 'برنامه‌ریزی شده',
    followUpDate: '1405/10/20',
    notes: '',
    visits: [
      { id: 'v1', date: '1405/10/01', result: 'مثبت' },
      { id: 'v2', date: '1405/10/05', result: 'نیاز به پیگیری' },
    ],
    calls: [{ id: 'c1', date: '1405/10/03', result: 'قرارداد جدید' }],
  },
  {
    id: 'p2',
    name: 'داروخانه امید',
    address: 'تهران، بلوار کشاورز، پلاک ۱۲۰',
    phone: '021-88990011',
    founder: 'دکتر کریمی',
    orderManager: 'خانم حسینی',
    customerName: 'خانم مریم حسینی',
    customerRole: 'مسئول سفارشات',
    customerAddress: 'تهران، یوسف‌آباد',
    customerPhone: '09120001122',
    requestedItems: 'آنتی‌بیوتیک‌ها',
    suggestedProducts: 'سرم پوستی',
    paymentTerms: 'چک ۳۰ روزه',
    negotiationResult: 'در حال بررسی',
    followUpStatus: 'فوری',
    followUpDate: '1405/10/10',
    notes: 'پیگیری قبل از ساعت ۱۳ انجام شود.',
    visits: [{ id: 'v3', date: '1405/10/02', result: 'نیاز به پیگیری' }],
    calls: [],
  },
  {
    id: 'p3',
    name: 'داروخانه بهار',
    address: 'کرج، میدان شهدا، نبش کوچه ۳',
    phone: '026-32221144',
    founder: 'دکتر نوری',
    orderManager: 'آقای شریفی',
    customerName: 'آقای سعید شریفی',
    customerRole: 'مدیر داخلی',
    customerAddress: 'کرج، عظیمیه',
    customerPhone: '09351112233',
    requestedItems: 'داروهای تخصصی',
    suggestedProducts: 'ویتامین D3',
    paymentTerms: 'چک ۴۵ روزه',
    negotiationResult: 'ارسال پیش‌فاکتور',
    followUpStatus: 'نیاز به تماس',
    followUpDate: '1405/10/14',
    notes: '',
    visits: [],
    calls: [{ id: 'c2', date: '1405/10/04', result: 'مثبت' }],
  },
];

let pharmacies = loadPharmacies();
let activePharmacyId = pharmacies[0]?.id || null;
let activeLogTab = 'visits';
let activeFollowupFilter = 'همه';
let pendingExitAction = 'app'; // 'app' | 'logout'

// ---------- کمکی‌ها ----------
function loadPharmacies() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DATA);
    return raw ? JSON.parse(raw) : structuredClone(DEFAULT_PHARMACIES);
  } catch {
    return structuredClone(DEFAULT_PHARMACIES);
  }
}

function savePharmacies() {
  localStorage.setItem(STORAGE_KEYS.DATA, JSON.stringify(pharmacies));
}

function normalizePersian(str = '') {
  return String(str)
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .trim()
    .toLowerCase();
}

function jalaliToComparable(dateStr = '') {
  const clean = normalizePersian(dateStr).replace(/[^\d/]/g, '');
  const parts = clean.split('/').map((n) => n.padStart(2, '0'));
  if (parts.length !== 3) return 99999999;
  return Number(parts[0].padStart(4, '0') + parts[1] + parts[2]);
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add('hidden'), 2200);
}

function copyText(text) {
  navigator.clipboard?.writeText(text).then(() => showToast('کپی شد: ' + text));
}

function getStatusClass(status) {
  if (status === 'مثبت' || status === 'انجام شده') return 'status-green';
  if (status === 'فوری') return 'status-red';
  if (status === 'نیاز به پیگیری' || status === 'نیاز به تماس') return 'status-blue';
  return 'status-amber';
}

// ---------- نشست کاربری (۳۰ روزه) ----------
function getValidSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SESSION);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session.expiresAt || Date.now() > session.expiresAt) {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

function initAuth() {
  const session = getValidSession();
  const loginScreen = document.getElementById('login-screen');
  const appShell = document.getElementById('app-shell');

  if (session) {
    loginScreen.classList.add('hidden');
    appShell.classList.remove('hidden');
    setupBackGuard();
    renderAll();
  } else {
    loginScreen.classList.remove('hidden');
    appShell.classList.add('hidden');
  }
}

document.getElementById('login-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value.trim();
  const company = document.getElementById('login-company').value.trim();
  if (!username || !password || !company) return;

  const session = {
    username,
    company,
    loginAt: Date.now(),
    expiresAt: Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000,
  };
  localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session));
  showToast('ورود موفقیت‌آمیز بود');
  initAuth();
});

// ---------- محافظ خروج با دکمه Back ----------
function setupBackGuard() {
  history.pushState({ appGuard: true }, '', location.href);
  window.onpopstate = () => {
    if (!getValidSession()) return;
    pendingExitAction = 'app';
    document.getElementById('exit-modal-text').textContent = 'آیا از خروج از برنامه مطمئن هستید؟';
    document.getElementById('exit-modal').classList.remove('hidden');
    history.pushState({ appGuard: true }, '', location.href);
  };
}

document.getElementById('exit-cancel-btn').addEventListener('click', () => {
  document.getElementById('exit-modal').classList.add('hidden');
});

document.getElementById('exit-confirm-btn').addEventListener('click', () => {
  document.getElementById('exit-modal').classList.add('hidden');
  if (pendingExitAction === 'logout') {
    localStorage.removeItem(STORAGE_KEYS.SESSION);
    initAuth();
    showToast('از حساب کاربری خارج شدید');
  } else {
    window.onpopstate = null;
    history.back();
  }
});

// ---------- رندر تب‌ها ----------
function renderAll() {
  renderDashboard();
  renderPharmacyList();
  renderFollowups();
  renderSettings();
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-view').forEach((s) => s.classList.remove('active'));
  document.getElementById(`tab-${tabName}`).classList.add('active');
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  if (tabName === 'followups') renderFollowups();
  if (tabName === 'pharmacies') renderPharmacyList();
  if (tabName === 'settings') renderSettings();
}

document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

function renderDashboard() {
  const p = pharmacies.find((item) => item.id === activePharmacyId) || pharmacies[0];
  if (!p) return;

  const logs = activeLogTab === 'visits' ? p.visits : p.calls;

  document.getElementById('dashboard-content').innerHTML = `
    <div class="section-card">
      <div class="card-header">
        <h2>🏥 اطلاعات داروخانه</h2>
        <span class="lock-badge">🔒 فقط مدیر</span>
      </div>
      <div class="card-body">
        <div class="info-row"><strong>${p.name}</strong></div>
        <div class="info-row"><span class="info-label">آدرس:</span><span>${p.address}</span></div>
        <div class="info-row">
          <span class="info-label">تلفن:</span>
          <div>
            <span>${p.phone}</span>
            <button class="copy-btn" onclick="copyText('${p.phone}')">کپی</button>
          </div>
        </div>
        <div class="info-row"><span class="info-label">مؤسس: ${p.founder}</span><span class="info-label">مسئول سفارشات: ${p.orderManager}</span></div>
      </div>
    </div>

    <div class="section-card">
      <div class="card-header">
        <h2>👥 اطلاعات مشتری</h2>
        <span class="lock-badge">🔒 فقط مدیر</span>
      </div>
      <div class="card-body">
        <div class="info-row"><span class="info-label">نام و نام خانوادگی:</span><span>${p.customerName}</span></div>
        <div class="info-row"><span class="info-label">سمت:</span><span>${p.customerRole}</span></div>
        <div class="info-row"><span class="info-label">آدرس:</span><span>${p.customerAddress}</span></div>
        <div class="info-row">
          <span class="info-label">تلفن:</span>
          <div>
            <span>${p.customerPhone}</span>
            <button class="copy-btn" onclick="copyText('${p.customerPhone}')">کپی</button>
          </div>
        </div>
      </div>
    </div>

    <div class="section-card">
      <div class="card-header">
        <h2>📋 اطلاعات ویزیت و پیگیری بعدی</h2>
      </div>
      <div class="card-body">
        <div class="grid-2">
          <div class="form-group">
            <label>اقلام درخواستی</label>
            <input id="f-requested" value="${p.requestedItems}" />
          </div>
          <div class="form-group">
            <label>محصولات پیشنهادی</label>
            <input id="f-suggested" value="${p.suggestedProducts}" />
          </div>
          <div class="form-group">
            <label>شرایط پرداخت</label>
            <input id="f-payment" value="${p.paymentTerms}" />
          </div>
          <div class="form-group">
            <label>نتیجه مذاکره</label>
            <input id="f-negotiation" value="${p.negotiationResult}" />
          </div>
          <div class="form-group">
            <label>وضعیت پیگیری</label>
            <select id="f-status">
              ${['برنامه‌ریزی شده', 'فوری', 'نیاز به تماس', 'انجام شده']
                .map((s) => `<option value="${s}" ${p.followUpStatus === s ? 'selected' : ''}>${s}</option>`)
                .join('')}
            </select>
          </div>
          <div class="form-group">
            <label>تاریخ پیگیری (شمسی)</label>
            <input id="f-date" placeholder="1405/10/25" value="${p.followUpDate}" />
          </div>
        </div>
        <div class="form-group">
          <label>یادداشت‌های تکمیلی</label>
          <textarea id="f-notes" rows="2" placeholder="یادداشت‌های خود را وارد کنید...">${p.notes}</textarea>
        </div>
        <button class="btn-primary full-width" id="btn-save-visit">ذخیره اطلاعات و به‌روزرسانی خودکار پیگیری‌ها</button>
      </div>
    </div>

    <div class="section-card">
      <div class="log-tabs">
        <button class="log-tab-btn ${activeLogTab === 'visits' ? 'active' : ''}" onclick="setLogTab('visits')">سوابق ویزیت حضوری</button>
        <button class="log-tab-btn ${activeLogTab === 'calls' ? 'active' : ''}" onclick="setLogTab('calls')">سوابق تماس تلفنی</button>
      </div>
      <div class="card-body">
        ${logs
          .map(
            (l, idx) => `
          <div class="log-item">
            <div>
              <strong>${activeLogTab === 'visits' ? 'ویزیت' : 'تماس'} ${idx + 1}</strong>
              <div class="info-label">تاریخ: ${l.date}</div>
            </div>
            <span class="status-pill ${getStatusClass(l.result)}">${l.result}</span>
          </div>`
          )
          .join('') || '<p class="info-label">موردی ثبت نشده است.</p>'}
        <div class="grid-2" style="margin-top:10px">
          <input id="new-log-date" placeholder="تاریخ شمسی (1405/10/18)" />
          <select id="new-log-result">
            <option value="مثبت">مثبت</option>
            <option value="نیاز به پیگیری">نیاز به پیگیری</option>
            <option value="قرارداد جدید">قرارداد جدید</option>
          </select>
        </div>
        <button class="btn-outline full-width" style="margin-top:8px" id="btn-add-log">افزودن سابقه جدید</button>
      </div>
    </div>
  `;

  document.getElementById('btn-save-visit').addEventListener('click', () => {
    p.requestedItems = document.getElementById('f-requested').value.trim();
    p.suggestedProducts = document.getElementById('f-suggested').value.trim();
    p.paymentTerms = document.getElementById('f-payment').value.trim();
    p.negotiationResult = document.getElementById('f-negotiation').value.trim();
    p.followUpStatus = document.getElementById('f-status').value;
    p.followUpDate = document.getElementById('f-date').value.trim();
    p.notes = document.getElementById('f-notes').value.trim();
    savePharmacies();
    renderFollowups();
    showToast('ذخیره شد و در لیست پیگیری‌ها مرتب گردید');
  });

  document.getElementById('btn-add-log').addEventListener('click', () => {
    const date = document.getElementById('new-log-date').value.trim() || '1405/10/15';
    const result = document.getElementById('new-log-result').value;
    const target = activeLogTab === 'visits' ? p.visits : p.calls;
    target.unshift({ id: Date.now().toString(), date, result });
    savePharmacies();
    renderDashboard();
    showToast('سابقه جدید اضافه شد');
  });
}

function setLogTab(tab) {
  activeLogTab = tab;
  renderDashboard();
}

function renderPharmacyList() {
  const input = document.getElementById('pharmacy-search');
  const query = normalizePersian(input.value);
  document.getElementById('clear-search').classList.toggle('hidden', !query);

  const filtered = pharmacies
    .filter((p) => {
      if (!query) return true;
      return normalizePersian(`${p.name} ${p.address} ${p.customerName} ${p.founder}`).includes(query);
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'fa'));

  document.getElementById('pharmacy-count').textContent = `${filtered.length} داروخانه`;
  document.getElementById('pharmacy-list').innerHTML =
    filtered
      .map(
        (p) => `
      <div class="pharmacy-card" onclick="openPharmacy('${p.id}')">
        <h3>${p.name}</h3>
        <div class="pharmacy-meta">${p.address}</div>
        <div class="pharmacy-meta">مشتری: ${p.customerName} | پیگیری: ${p.followUpDate || '-'}</div>
      </div>`
      )
      .join('') || '<div class="section-card card-body">داروخانه‌ای با این مشخصات پیدا نشد.</div>';
}

function openPharmacy(id) {
  activePharmacyId = id;
  renderDashboard();
  switchTab('dashboard');
}

document.getElementById('pharmacy-search').addEventListener('input', renderPharmacyList);
document.getElementById('clear-search').addEventListener('click', () => {
  document.getElementById('pharmacy-search').value = '';
  renderPharmacyList();
});

function renderFollowups() {
  const list = pharmacies
    .filter((p) => p.followUpDate)
    .filter((p) => activeFollowupFilter === 'همه' || p.followUpStatus === activeFollowupFilter)
    .sort((a, b) => {
      const aDone = a.followUpStatus === 'انجام شده' ? 1 : 0;
      const bDone = b.followUpStatus === 'انجام شده' ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      return jalaliToComparable(a.followUpDate) - jalaliToComparable(b.followUpDate);
    });

  document.getElementById('followup-list').innerHTML =
    list
      .map(
        (p) => `
      <div class="followup-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
          <h3>${p.name}</h3>
          <span class="status-pill ${getStatusClass(p.followUpStatus)}">${p.followUpStatus}</span>
        </div>
        <div class="pharmacy-meta">📅 تاریخ پیگیری: <strong>${p.followUpDate}</strong></div>
        <div class="pharmacy-meta">مشتری: ${p.customerName}</div>
        <button class="btn-outline full-width" style="margin-top:6px" onclick="openPharmacy('${p.id}')">مشاهده پرونده / ثبت نتیجه</button>
      </div>`
      )
      .join('') || '<div class="section-card card-body">پیگیری ثبت‌شده‌ای وجود ندارد.</div>';
}

document.querySelectorAll('#followup-filters .filter-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('#followup-filters .filter-chip').forEach((c) => c.classList.remove('active'));
    chip.classList.add('active');
    activeFollowupFilter = chip.dataset.filter;
    renderFollowups();
  });
});

function renderSettings() {
  const s = getValidSession();
  if (!s) return;
  const daysLeft = Math.max(0, Math.ceil((s.expiresAt - Date.now()) / (24 * 60 * 60 * 1000)));
  document.getElementById('settings-session-info').innerHTML = `
    <div class="info-row"><span class="info-label">نام کاربری:</span><strong>${s.username}</strong></div>
    <div class="info-row"><span class="info-label">شرکت پخش:</span><strong>${s.company}</strong></div>
    <div class="info-row"><span class="info-label">اعتبار نشست باقی‌مانده:</span><strong>${daysLeft} روز</strong></div>
  `;
}

document.getElementById('btn-logout').addEventListener('click', () => {
  pendingExitAction = 'logout';
  document.getElementById('exit-modal-text').textContent = 'آیا مطمئن هستید می‌خواهید از حساب کاربری خارج شوید؟';
  document.getElementById('exit-modal').classList.remove('hidden');
});

document.getElementById('btn-reset-demo').addEventListener('click', () => {
  pharmacies = structuredClone(DEFAULT_PHARMACIES);
  savePharmacies();
  activePharmacyId = pharmacies[0].id;
  renderAll();
  showToast('اطلاعات نمونه بازنشانی شد');
});

// شروع برنامه
initAuth();
