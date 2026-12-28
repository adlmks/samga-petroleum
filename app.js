const SUPABASE_URL = 'https://arwwweberbnerjdxxutm.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_BbudDq25XylcsTIVm1UdcQ_Bq0rr9gt';
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const SESSION_KEY = 'samga_session_v1';
const VIEW_MODE_KEY = 'samga_view_mode_v1';
const DELETE_PIN = '2006';

const ROLE_LABELS = {
  head_admin: 'Главный Администратор',
  admin: 'Администратор',
  safety_officer: 'Сотрудник ТБ',
  viewer: 'Наблюдатель'
};

const ROLE_PRIORITY = {
  head_admin: 0,
  admin: 1,
  safety_officer: 2,
  viewer: 3
};

const VEHICLE_ACT_FILES = {
  '015YZ06': {
    install: 'templates/015YZ06/АКТ Установки 015YZ06.docx',
    defect: 'templates/015YZ06/АКТ Дефектный 015YZ06.docx'
  },
  '028YF06': {
    install: 'templates/028YF06/АКТ Установки 028YF06.docx',
    defect: 'templates/028YF06/АКТ Дефектный 028YF06.docx'
  },
  '104BCR02': {
    install: 'templates/104BCR02/АКТ Установки 104BCR02.docx',
    defect: 'templates/104BCR02/АКТ Дефектный 104BCR02.docx'
  },
  '105YX06': {
    install: 'templates/105YX06/АКТ Установки 105YX06.docx',
    defect: 'templates/105YX06/АКТ Дефектный 105YX06.docx'
  },
  '328BUE02': {
    install: 'templates/328BUE02/АКТ Установки 328BUE02.docx',
    defect: 'templates/328BUE02/АКТ Дефектный 328BUE02.docx'
  },
  '364BH06': {
    install: 'templates/364BH06/АКТ Установки 364BH06.docx',
    defect: 'templates/364BH06/АКТ Дефектный 364BH06.docx'
  },
  '380AFP01': {
    install: 'templates/380AFP01/АКТ Установки 380AFP01.docx',
    defect: 'templates/380AFP01/АКТ Дефектный 380AFP01.docx'
  },
  '389BEC13': {
    install: 'templates/389BEC13/АКТ Установки 389BEC13.docx',
    defect: 'templates/389BEC13/АКТ Дефектный 389BEC13.docx'
  },
  '396BD06': {
    install: 'templates/396BD06/АКТ Установки 396BD06.docx',
    defect: 'templates/396BD06/АКТ Дефектный 396BD06.docx'
  },
  '397BD06': {
    install: 'templates/397BD06/АКТ Установки 397BD06.docx',
    defect: 'templates/397BD06/АКТ Дефектный 397BD06.docx'
  },
  '399BD06': {
    install: 'templates/399BD06/АКТ Установки 399BD06.docx',
    defect: 'templates/399BD06/АКТ Дефектный 399BD06.docx'
  },
  '401BD06': {
    install: 'templates/401BD06/АКТ Установки 401BD06.docx',
    defect: 'templates/401BD06/АКТ Дефектный 401BD06.docx'
  },
  '618AQM06': {
    install: 'templates/618AQM06/АКТ Установки 618AQM06.docx',
    defect: 'templates/618AQM06/АКТ Дефектный 618AQM06.docx'
  },
  '645BD06': {
    install: 'templates/645BD06/АКТ Установки 645BD06.docx',
    defect: 'templates/645BD06/АКТ Дефектный 645BD06.docx'
  },
  '835BF06': {
    install: 'templates/835BF06/АКТ Установки 835BF06.docx',
    defect: 'templates/835BF06/АКТ Дефектный 835BF06.docx'
  },
  '933BMT02': {
    install: 'templates/933BMT02/АКТ Установки 933BMT02.docx',
    defect: 'templates/933BMT02/АКТ Дефектный 933BMT02.docx'
  },
  '984BCR02': {
    install: 'templates/984BCR02/АКТ Установки 984BCR02.docx',
    defect: 'templates/984BCR02/АКТ Дефектный 984BCR02.docx'
  }
};

let users = [];
let employees = [];
let vehicles = [];
let auditLogs = [];
let currentUser = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
let activeTab = 'monitoring';
let viewMode = localStorage.getItem(VIEW_MODE_KEY) === 'cards' ? 'cards' : 'table';
let selectedPhotoFile = null;
let pinModalResolver = null;
let phoneWarnResolver = null;
let realtimeChannel = null;

function normalizeRole(role) {
  const clean = String(role || '').trim().toLowerCase();
  if (clean === 'head_admin' || clean === 'super_admin' || clean === 'главный администратор') {
    return 'head_admin';
  }
  if (clean === 'admin' || clean === 'администратор') {
    return 'admin';
  }
  if (
    clean === 'safety_officer' ||
    clean === 'tb' ||
    clean === 'сотрудник тб' ||
    clean === 'инженер тб'
  ) {
    return 'safety_officer';
  }
  return 'viewer';
}

function getRoleLabel(role) {
  return ROLE_LABELS[normalizeRole(role)];
}

function canEditData() {
  const role = normalizeRole(currentUser?.role);
  return role === 'head_admin' || role === 'admin';
}

function canManageUsers() {
  return normalizeRole(currentUser?.role) === 'head_admin';
}

function canViewVehicles() {
  return normalizeRole(currentUser?.role) !== 'safety_officer';
}

function renderStats() {
  updateKpi();
  updateVehicleKpi();
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createIdPlaceholder(name, division) {
  const color = division === 'SAMGA'
    ? '#7dd3fc'
    : division === 'AZIMUT'
      ? '#93c5fd'
      : '#cbd5e1';

  const initials = (name || 'SP')
    .split(' ')
    .slice(0, 2)
    .map(w => w[0] || '')
    .join('')
    .toUpperCase();
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">
      <rect width="320" height="200" rx="14" fill="#f1f5f9"/>
      <rect width="320" height="44" rx="14" fill="#35628e"/>
      <rect y="30" width="320" height="14" fill="#35628e"/>
      <text x="16" y="28" fill="${color}" font-family="Arial, sans-serif" font-size="14" font-weight="bold">УДОСТОВЕРЕНИЕ • ${escapeHtml(division)}</text>
      <circle cx="56" cy="112" r="28" fill="#cbd5e1"/>
      <text x="56" y="119" text-anchor="middle" fill="#334155" font-family="Arial, sans-serif" font-size="18" font-weight="bold">${escapeHtml(initials)}</text>
      <rect x="100" y="92" width="180" height="12" rx="6" fill="#cbd5e1"/>
      <rect x="100" y="114" width="140" height="10" rx="5" fill="#e2e8f0"/>
      <rect x="100" y="134" width="110" height="10" rx="5" fill="#e2e8f0"/>
      <text x="16" y="182" fill="#64748b" font-family="Arial, sans-serif" font-size="11">${escapeHtml(name)}</text>
    </svg>
  `;
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

// Загрузка данных из БД
async function loadData() {
  const [
    { data: uData, error: uErr },
    { data: eData, error: eErr },
    { data: vData, error: vErr }
  ] = await Promise.all([
    db.from('app_users').select('*'),
    db.from('employees').select('*').order('id', { ascending: false }),
    db.from('vehicles').select('*').order('id', { ascending: true })
  ]);

  if (uErr) console.error('Ошибка загрузки app_users:', uErr);
  if (eErr) console.error('Ошибка загрузки employees:', eErr);
  if (vErr) console.error('Ошибка загрузки vehicles:', vErr);

  users = uData || [];
  employees = (eData || []).map(e => ({
    id: e.id,
    name: e.name,
    phone: e.phone,
    arrivalDate: e.arrival_date,
    division: e.division,
    group: e.emp_group,
    wagonNumber: e.wagon_number || '',
    daysWorked: e.days_worked,
    uniform: Boolean(e.uniform),
    uniformSize: e.uniform_size || '',
    boots: Boolean(e.boots),
    bootsSize: e.boots_size || '',
    hat: Boolean(e.hat),
    photo: e.photo_url || createIdPlaceholder(e.name, e.division)
  }));

  vehicles = (vData || []).map(v => ({
    id: v.id,
    model: v.model,
    vin: v.vin || '',
    plateNumber: v.plate_number || '',
    fuelCard: v.fuel_card || '',
    year: v.year,
    tanksCount: v.tanks_count ?? 1,
    fuelType: v.fuel_type || 'бензин'
  }));
}

// ==================== ЛОГИ ====================

async function loadAuditLogs() {
  if (!canManageUsers()) {
    auditLogs = [];
    return;
  }
  const { data, error } = await db
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(300);

  if (error) {
    console.error('Ошибка загрузки audit_logs:', error);
    return;
  }
  auditLogs = data || [];
}

async function writeAuditLog(action, entityType = null, entityId = null) {
  if (!currentUser) return;
  const entry = {
    user_id: currentUser.id,
    user_name: currentUser.name || '',
    action,
    entity_type: entityType,
    entity_id: entityId != null ? String(entityId) : null
  };

  const { data, error } = await db
    .from('audit_logs')
    .insert(entry)
    .select()
    .single();

  if (error) {
    console.error('Ошибка записи лога:', error);
    return;
  }
  if (data && canManageUsers()) {
    auditLogs = [data, ...auditLogs.filter(item => item.id !== data.id)].slice(0, 300);
    if (activeTab === 'logs') renderLogs();
  }
}

function formatBoolPpe(enabled, size = '') {
  if (!enabled) return '✕';
  return size ? `✓ (${size})` : '✓';
}

function buildEmployeeDiff(before, after, photoChanged = false) {
  const changes = [];
  const pushDiff = (label, oldVal, newVal) => {
    const a = String(oldVal ?? '').trim();
    const b = String(newVal ?? '').trim();
    if (a !== b) changes.push(`${label}: ${a || '—'} → ${b || '—'}`);
  };

  pushDiff('ФИО', before.name, after.name);
  pushDiff('телефон', before.phone, after.phone);
  pushDiff('дата прибытия', before.arrivalDate, after.arrival_date);
  pushDiff('подразделение', before.division, after.division);
  pushDiff('группа', before.group, after.emp_group);
  pushDiff('вагон', before.wagonNumber, after.wagon_number);
  pushDiff('дней', before.daysWorked, after.days_worked);

  const oldUniform = formatBoolPpe(before.uniform, before.uniformSize);
  const newUniform = formatBoolPpe(after.uniform, after.uniform_size);
  if (oldUniform !== newUniform) changes.push(`спецодежда: ${oldUniform} → ${newUniform}`);

  const oldBoots = formatBoolPpe(before.boots, before.bootsSize);
  const newBoots = formatBoolPpe(after.boots, after.boots_size);
  if (oldBoots !== newBoots) changes.push(`спецобувь: ${oldBoots} → ${newBoots}`);

  const oldHat = formatBoolPpe(before.hat);
  const newHat = formatBoolPpe(after.hat);
  if (oldHat !== newHat) changes.push(`шапка: ${oldHat} → ${newHat}`);

  if (photoChanged) changes.push('фото удостоверения обновлено');
  return changes;
}

function buildVehicleDiff(before, after) {
  const changes = [];
  const pushDiff = (label, oldVal, newVal) => {
    const a = String(oldVal ?? '').trim();
    const b = String(newVal ?? '').trim();
    if (a !== b) changes.push(`${label}: ${a || '—'} → ${b || '—'}`);
  };

  pushDiff('марка', before.model, after.model);
  pushDiff('VIN', before.vin, after.vin);
  pushDiff('гос №', before.plateNumber, after.plate_number);
  pushDiff('топливная карта', before.fuelCard, after.fuel_card);
  pushDiff('год', before.year, after.year);
  pushDiff('баков', before.tanksCount, after.tanks_count);
  pushDiff('топливо', before.fuelType, after.fuel_type);
  return changes;
}

function buildUserDiff(before, after) {
  const changes = [];
  const pushDiff = (label, oldVal, newVal) => {
    const a = String(oldVal ?? '').trim();
    const b = String(newVal ?? '').trim();
    if (a !== b) changes.push(`${label}: ${a || '—'} → ${b || '—'}`);
  };

  pushDiff('ID', before.id, after.id);
  pushDiff('имя', before.name, after.name);
  pushDiff('роль', getRoleLabel(before.role), getRoleLabel(after.role));
  if (String(before.password ?? '') !== String(after.password ?? '')) {
    changes.push('пароль изменён');
  }
  return changes;
}

async function uploadIdPhoto(file) {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await db.storage.from('id-photos').upload(fileName, file);
  if (error) throw error;
  const { data } = db.storage.from('id-photos').getPublicUrl(fileName);
  return data.publicUrl;
}

// ==================== АВТОРИЗАЦИЯ ====================
document.getElementById('loginForm').addEventListener('submit', function (e) {
  e.preventDefault();
  attemptLogin(
    document.getElementById('loginId').value.trim(),
    document.getElementById('loginPassword').value.trim()
  );
});

function attemptLogin(id, pass) {
  const errEl = document.getElementById('loginError');
  const found = users.find(u => u.id === id && u.password === pass);
  if (!found) {
    errEl.textContent = 'Неверный ID или пароль.';
    errEl.classList.remove('hidden');
    return;
  }
  errEl.classList.add('hidden');
  currentUser = found;
  localStorage.setItem(SESSION_KEY, JSON.stringify(currentUser));
  initApp();
}

function logout() {
  currentUser = null;
  localStorage.removeItem(SESSION_KEY);
  document.getElementById('appView').classList.add('hidden');
  document.getElementById('loginView').classList.remove('hidden');
}

// ==================== ИНИЦИАЛИЗАЦИЯ ====================
function initApp() {
  if (currentUser) {
    const fresh = users.find(u => u.id === currentUser.id);
    if (fresh) {
      currentUser = fresh;
      localStorage.setItem(SESSION_KEY, JSON.stringify(currentUser));
    } else if (users.length > 0) {
      currentUser = null;
      localStorage.removeItem(SESSION_KEY);
    }
  }

  if (!currentUser) {
    document.getElementById('loginView').classList.remove('hidden');
    document.getElementById('appView').classList.add('hidden');
    return;
  }

  document.getElementById('loginView').classList.add('hidden');
  document.getElementById('appView').classList.remove('hidden');

  const canManage = canManageUsers();
  const canEdit = canEditData();
  const canSeeVehicles = canViewVehicles();

  document.getElementById('currentUserName').textContent = currentUser.name;
  document.getElementById('currentUserRole').textContent = getRoleLabel(currentUser.role);

  document.getElementById('tabVehicles').classList.toggle('hidden', !canSeeVehicles);
  document.getElementById('tabUsers').classList.toggle('hidden', !canManage);
  document.getElementById('tabLogs').classList.toggle('hidden', !canManage);
  document.getElementById('addEmployeeBtn').classList.toggle('hidden', !canEdit);
  document.getElementById('actionsHeader').classList.toggle('hidden', !canEdit);
  document.getElementById('addVehicleBtn').classList.toggle('hidden', !canEdit);
  document.getElementById('vehicleActionsHeader').classList.toggle('hidden', !canEdit);

  const nextTab =
    ((activeTab === 'users' || activeTab === 'logs') && !canManage) ||
      (activeTab === 'vehicles' && !canSeeVehicles)
      ? 'monitoring'
      : activeTab;

  switchTab(nextTab);
  setViewMode(viewMode);
  renderVehicles();
  if (canManage) renderUsers();
  subscribeRealtime();
}

function switchTab(tab) {
  if ((tab === 'users' || tab === 'logs') && !canManageUsers()) {
    tab = 'monitoring';
  }
  if (tab === 'vehicles' && !canViewVehicles()) {
    tab = 'monitoring';
  }
  activeTab = tab;

  document.getElementById('monitoringSection').classList.toggle('hidden', tab !== 'monitoring');
  document.getElementById('vehiclesSection').classList.toggle('hidden', tab !== 'vehicles');
  document.getElementById('usersSection').classList.toggle('hidden', tab !== 'users');
  document.getElementById('logsSection').classList.toggle('hidden', tab !== 'logs');

  document.getElementById('tabMonitoring').classList.toggle('active', tab === 'monitoring');
  document.getElementById('tabVehicles').classList.toggle('active', tab === 'vehicles');
  document.getElementById('tabUsers').classList.toggle('active', tab === 'users');
  document.getElementById('tabLogs').classList.toggle('active', tab === 'logs');

  if (tab === 'logs') {
    refreshLogs();
  }
}

function setViewMode(mode) {
  viewMode = mode === 'cards' ? 'cards' : 'table';
  localStorage.setItem(VIEW_MODE_KEY, viewMode);

  const isTable = viewMode === 'table';
  document.getElementById('viewTableBtn').className = isTable
    ? 'px-3 py-1.5 text-xs font-semibold bg-[#3b6998] text-white cursor-pointer'
    : 'px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-sky-50 cursor-pointer';
  document.getElementById('viewCardsBtn').className = !isTable
    ? 'px-3 py-1.5 text-xs font-semibold bg-[#3b6998] text-white cursor-pointer'
    : 'px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-sky-50 cursor-pointer';
  renderEmployees();
}

// ==================== ВАГОНЫ И ФИЛЬТРЫ ====================
function populateWagonFilters() {
  const topSel = document.getElementById('filterWagonTop');
  const botSel = document.getElementById('filterWagonBottom');
  if (!topSel || !botSel) return;

  topSel.className =
    'wagon-pill-select w-full sm:w-auto sm:min-w-[148px] pl-4 pr-9 py-3 rounded-2xl bg-[#eef4fa] hover:bg-[#e1ecf7] text-[#1e334a] text-sm font-medium outline-none focus:ring-2 focus:ring-[#5b8ec2]/20 whitespace-nowrap transition cursor-pointer';

  const currentVal = topSel.value || 'ALL';
  const wagons = [...new Set(
    employees.map(e => (e.wagonNumber || '').trim()).filter(Boolean)
  )].sort((a, b) => a.localeCompare(b, 'ru', { numeric: true }));

  const optionsHtml =
    '<option value="ALL">Все вагоны</option>' +
    wagons.map(w => `<option value="${escapeHtml(w)}">Вагон ${escapeHtml(w)}</option>`).join('');

  topSel.innerHTML = optionsHtml;
  botSel.innerHTML = optionsHtml;

  const validVal = wagons.includes(currentVal) ? currentVal : 'ALL';
  topSel.value = validVal;
  botSel.value = validVal;
}

function syncWagonFilters(source) {
  const topSel = document.getElementById('filterWagonTop');
  const botSel = document.getElementById('filterWagonBottom');
  if (source === 'top') botSel.value = topSel.value;
  else topSel.value = botSel.value;
  renderEmployees();
}

function resetFilters() {
  document.getElementById('searchInput').value = '';
  document.getElementById('filterDivision').value = 'ALL';
  document.getElementById('filterGroup').value = 'ALL';
  document.getElementById('filterWagonTop').value = 'ALL';
  document.getElementById('filterWagonBottom').value = 'ALL';
  document.getElementById('filterPpe').value = 'ALL';
  renderEmployees();
}

// ==================== СОТРУДНИКИ ====================
function getFilteredEmployees() {
  const q = document.getElementById('searchInput').value.trim().toLowerCase();
  const div = document.getElementById('filterDivision').value;
  const grp = document.getElementById('filterGroup').value;
  const wagon = document.getElementById('filterWagonTop').value;
  const ppe = document.getElementById('filterPpe').value;

  return employees.filter(emp => {
    const matchSearch =
      !q ||
      emp.name.toLowerCase().includes(q) ||
      emp.phone.toLowerCase().includes(q) ||
      (emp.wagonNumber || '').toLowerCase().includes(q);
    const matchDiv = div === 'ALL' || emp.division === div;
    const matchGrp = grp === 'ALL' || emp.group === grp;
    const matchWagon = wagon === 'ALL' || (emp.wagonNumber || '').trim() === wagon;
    const isFull = emp.uniform && emp.boots && emp.hat;
    const matchPpe = ppe === 'ALL' || (ppe === 'FULL' ? isFull : !isFull);
    return matchSearch && matchDiv && matchGrp && matchWagon && matchPpe;
  });
}

function updateKpi() {
  const total = employees.length;
  const samga = employees.filter(e => e.division === 'SAMGA').length;
  const azimut = employees.filter(e => e.division === 'AZIMUT').length;
  const visitors = employees.filter(e => e.division === 'Посетитель').length;
  const fullPpe = employees.filter(e => e.uniform && e.boots && e.hat).length;
  const avgDays = total
    ? (employees.reduce((s, e) => s + Number(e.daysWorked || 0), 0) / total).toFixed(1)
    : 0;

  const setText = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };

  setText('kpiTotal', total);
  setText('kpiSamga', samga);
  setText('kpiAzimut', azimut);
  setText('kpiVisitor', visitors);
  setText('kpiFullPpe', fullPpe);
  setText('kpiAvgDays', avgDays);
}

function ppeBadge(label, ok, size = '') {
  const sizeText = ok && size ? ` (${escapeHtml(size)})` : '';
  return ok
    ? `<span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">${label}: ✓${sizeText}</span>`
    : `<span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-600 border border-rose-200">${label}: ✕</span>`;
}

function renderEmployees() {
  populateWagonFilters();
  updateKpi();
  const list = getFilteredEmployees();
  const canEdit = canEditData();

  document.getElementById('emptyState').classList.toggle('hidden', list.length > 0);
  document.getElementById('tableContainer').classList.toggle('hidden', list.length === 0 || viewMode !== 'table');
  document.getElementById('cardsContainer').classList.toggle('hidden', list.length === 0 || viewMode !== 'cards');

  const tbody = document.getElementById('employeeTableBody');
  tbody.innerHTML = list.map(emp => {
    const divClass = emp.division === 'SAMGA'
      ? 'bg-sky-50 text-sky-800 border-sky-200'
      : emp.division === 'AZIMUT'
        ? 'bg-indigo-50/80 text-indigo-800 border-indigo-200'
        : 'bg-slate-100 text-slate-700 border-slate-200';
    const wagonLabel = emp.wagonNumber
      ? `<span class="inline-flex px-2.5 py-0.5 rounded-md text-xs font-semibold bg-[#eef4fa] text-[#27425d] border border-[#c8d8e8]">Вагон ${escapeHtml(emp.wagonNumber)}</span>`
      : `<span class="text-xs text-[#8fa5bc]">Не указан</span>`;

    return `
      <tr class="hover:bg-sky-50/40 transition">
        <td class="py-3 px-4">
          <div class="flex items-center gap-3">
            <img src="${emp.photo}" alt="ID" onclick="openPhotoModal('${emp.id}')"
              class="w-14 h-9 rounded-lg object-cover border border-slate-200 cursor-pointer hover:opacity-80 shrink-0" title="Нажмите для увеличения" />
            <div class="font-semibold text-[#1e334a]">${escapeHtml(emp.name)}</div>
          </div>
        </td>
        <td class="py-3 px-4 text-[#4a6582] whitespace-nowrap">${escapeHtml(emp.phone)}</td>
        <td class="py-3 px-4">
          <span class="inline-flex px-2 py-0.5 rounded-md text-xs font-bold border ${divClass}">${escapeHtml(emp.division)}</span>
          <div class="text-xs text-[#5b7694] mt-0.5">${escapeHtml(emp.group)}</div>
        </td>
        <td class="py-3 px-4 whitespace-nowrap">${wagonLabel}</td>
        <td class="py-3 px-4 text-[#4a6582] whitespace-nowrap">${escapeHtml(emp.arrivalDate)}</td>
        <td class="py-3 px-4">
          <div class="flex items-center gap-2">
            ${canEdit ? `<button onclick="changeDays('${emp.id}', -1)" class="w-6 h-6 rounded bg-slate-200 hover:bg-slate-300 font-bold text-xs cursor-pointer">-</button>` : ''}
            <span class="font-bold text-[#1e334a] min-w-[2.2rem] text-center">${emp.daysWorked} дн.</span>
            ${canEdit ? `<button onclick="changeDays('${emp.id}', 1)" class="w-6 h-6 rounded bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold text-xs cursor-pointer">+</button>` : ''}
          </div>
        </td>
        <td class="py-3 px-4">
          <div class="flex flex-wrap gap-1">
            ${ppeBadge('Одежда', emp.uniform, emp.uniformSize)}
            ${ppeBadge('Обувь', emp.boots, emp.bootsSize)}
            ${ppeBadge('Шапка', emp.hat)}
          </div>
        </td>
        ${canEdit ? `
        <td class="py-3 px-4 text-right whitespace-nowrap">
          <button onclick="openEmployeeModal('${emp.id}')" class="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#eef4fa] hover:bg-[#e1ecf7] text-[#27425d] mr-1 cursor-pointer">Изм.</button>
          <button onclick="deleteEmployee('${emp.id}')" class="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer">Уд.</button>
        </td>` : ''}
      </tr>
    `;
  }).join('');

  const cards = document.getElementById('cardsContainer');
  cards.innerHTML = list.map(emp => {
    const divClass = emp.division === 'SAMGA'
      ? 'bg-sky-50 text-sky-800 border-sky-200'
      : 'bg-indigo-50/80 text-indigo-800 border-indigo-200';
    return `
      <div class="bg-white rounded-2xl border border-[#d8e3ef] p-4 shadow-sm flex flex-col gap-3">
        <div class="flex items-start gap-3">
          <img src="${emp.photo}" alt="ID" onclick="openPhotoModal('${emp.id}')"
            class="w-20 h-14 rounded-xl object-cover border border-slate-200 cursor-pointer shrink-0" />
          <div class="min-w-0">
            <h4 class="font-bold text-[#1e334a] text-sm truncate">${escapeHtml(emp.name)}</h4>
            <p class="text-xs text-[#5b7694]">${escapeHtml(emp.phone)}</p>
            <span class="inline-flex mt-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${divClass}">${escapeHtml(emp.division)}</span>
          </div>
        </div>
        <div class="text-xs text-[#4a6582] space-y-1 bg-[#f4f8fc] rounded-xl p-3">
          <div><span class="font-semibold">Группа:</span> ${escapeHtml(emp.group)}</div>
          <div><span class="font-semibold">Вагон:</span> ${emp.wagonNumber ? `Вагон ${escapeHtml(emp.wagonNumber)}` : 'Не указан'}</div>
          <div><span class="font-semibold">Прибытие:</span> ${escapeHtml(emp.arrivalDate)}</div>
          <div class="flex items-center justify-between pt-1">
            <span class="font-semibold">Отработано в месяце:</span>
            <div class="flex items-center gap-1.5">
              ${canEdit ? `<button onclick="changeDays('${emp.id}', -1)" class="w-6 h-6 rounded bg-slate-200 font-bold cursor-pointer">-</button>` : ''}
              <span class="font-bold text-[#1e334a]">${emp.daysWorked} дн.</span>
              ${canEdit ? `<button onclick="changeDays('${emp.id}', 1)" class="w-6 h-6 rounded bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold text-xs cursor-pointer">+</button>` : ''}
            </div>
          </div>
        </div>
        <div class="flex flex-wrap gap-1">
          ${ppeBadge('Одежда', emp.uniform, emp.uniformSize)}
          ${ppeBadge('Обувь', emp.boots, emp.bootsSize)}
          ${ppeBadge('Шапка', emp.hat)}
        </div>
        ${canEdit ? `
        <div class="flex gap-2 pt-2 border-t border-[#ebf1f7]">
          <button onclick="openEmployeeModal('${emp.id}')" class="flex-1 py-1.5 rounded-lg text-xs font-semibold bg-[#eef4fa] hover:bg-[#e1ecf7] text-[#27425d] cursor-pointer">Редактировать</button>
          <button onclick="deleteEmployee('${emp.id}')" class="py-1.5 px-3 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer">Удалить</button>
        </div>` : ''}
      </div>
    `;
  }).join('');
}

async function changeDays(id, delta) {
  if (!canEditData()) return;
  const emp = employees.find(e => String(e.id) === String(id));
  if (!emp) return;

  const prevDays = Number(emp.daysWorked || 0);
  const nextDays = Math.max(0, Math.min(31, prevDays + delta));
  if (nextDays === prevDays) return;

  const { error } = await db
    .from('employees')
    .update({ days_worked: nextDays, updated_at: new Date().toISOString() })
    .eq('id', emp.id);
  if (error) {
    alert('Ошибка сохранения дней: ' + error.message);
    return;
  }

  emp.daysWorked = nextDays;

  await writeAuditLog(
    `Изменил отработанные дни сотруднику «${emp.name}» (${prevDays} → ${nextDays} дн.)`,
    'employee',
    emp.id
  );
  renderEmployees();
}

// ==================== АВТОМОБИЛИ ====================
function updateVehicleKpi() {
  document.getElementById('vehKpiTotal').textContent = vehicles.length;
  document.getElementById('vehKpiPetrol').textContent = vehicles.filter(v => v.fuelType === 'бензин').length;
  document.getElementById('vehKpiDiesel').textContent = vehicles.filter(v => v.fuelType === 'д/т').length;
  document.getElementById('vehKpiGas').textContent = vehicles.filter(v => v.fuelType === 'газ/бензин').length;
}

function getFilteredVehicles() {
  const q = (document.getElementById('vehicleSearchInput')?.value || '').trim().toLowerCase();
  const fuel = document.getElementById('filterFuelType')?.value || 'ALL';

  return vehicles.filter(v => {
    const matchSearch =
      !q ||
      v.model.toLowerCase().includes(q) ||
      v.vin.toLowerCase().includes(q) ||
      v.plateNumber.toLowerCase().includes(q) ||
      (v.fuelCard || '').toLowerCase().includes(q);
    const matchFuel = fuel === 'ALL' || v.fuelType === fuel;
    return matchSearch && matchFuel;
  });
}

function renderVehicles() {
  updateVehicleKpi();
  const list = getFilteredVehicles();
  const canEdit = canEditData();

  document.getElementById('vehiclesEmptyState').classList.toggle('hidden', list.length > 0);
  document.getElementById('vehiclesTableContainer').classList.toggle('hidden', list.length === 0);

  const tbody = document.getElementById('vehiclesTableBody');
  tbody.innerHTML = list.map((v, idx) => {
    const cardHtml = v.fuelCard
      ? `<span class="font-mono text-xs font-semibold text-[#27425d] tracking-wide">${escapeHtml(v.fuelCard)}</span>`
      : `<span class="text-xs text-[#8fa5bc]">Не привязана</span>`;

    return `
      <tr onclick="openVehicleDetailModal('${v.id}')" class="hover:bg-sky-50/60 transition cursor-pointer">
        <td class="py-3 px-4 text-[#5b7694] font-semibold">${idx + 1}</td>
        <td class="py-3 px-4 font-semibold text-[#1e334a]">${escapeHtml(v.model)}</td>
        <td class="py-3 px-4 font-mono text-xs text-[#4a6582] whitespace-nowrap">${escapeHtml(v.vin)}</td>
        <td class="py-3 px-4 whitespace-nowrap">
          <span class="inline-flex px-2.5 py-0.5 rounded-md text-xs font-bold bg-[#eef4fa] text-[#27425d] border border-[#c8d8e8]">${escapeHtml(v.plateNumber)}</span>
        </td>
        <td class="py-3 px-4 whitespace-nowrap">${cardHtml}</td>
        <td class="py-3 px-4 whitespace-nowrap">
          <span class="inline-flex px-2 py-0.5 rounded-md text-xs font-semibold bg-sky-50 text-sky-800 border border-sky-200">${escapeHtml(v.fuelType)}</span>
        </td>
        ${canEdit ? `
        <td class="py-3 px-4 text-right whitespace-nowrap" onclick="event.stopPropagation()">
          <button onclick="openVehicleModal('${v.id}')" class="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#eef4fa] hover:bg-[#e1ecf7] text-[#27425d] mr-1 cursor-pointer">Изм.</button>
          <button onclick="deleteVehicle('${v.id}')" class="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer">Уд.</button>
        </td>` : ''}
      </tr>
    `;
  }).join('');
}

function openVehicleDetailModal(id) {
  if (!canViewVehicles()) return;
  const v = vehicles.find(x => String(x.id) === String(id));
  if (!v) return;

  document.getElementById('vehDetailTitle').textContent = v.model;
  document.getElementById('vehDetailPlate').textContent = v.plateNumber || 'Не указан';
  document.getElementById('vehDetailFuel').textContent = v.fuelType || 'Не указан';
  document.getElementById('vehDetailVin').textContent = v.vin || 'Не указан';
  document.getElementById('vehDetailCard').textContent = v.fuelCard || 'Не привязана';
  document.getElementById('vehDetailYear').textContent = v.year ? String(v.year) : 'Не указан';
  document.getElementById('vehDetailTanks').textContent = v.tanksCount ? `${v.tanksCount} шт.` : 'Не указано';

  const installBtn = document.getElementById('vehDownloadInstallActBtn');
  if (installBtn) {
    const path = getVehicleActPath(v.plateNumber, 'install');
    installBtn.disabled = !path;
    installBtn.onclick = () => downloadVehicleActFile(v, 'install');
  }

  const defectBtn = document.getElementById('vehDownloadDefectActBtn');
  if (defectBtn) {
    const path = getVehicleActPath(v.plateNumber, 'defect');
    defectBtn.disabled = !path;
    defectBtn.onclick = () => downloadVehicleActFile(v, 'defect');
  }

  function getVehicleActPath(plateNumber, type) {
  const key = String(plateNumber || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const entry = VEHICLE_ACT_FILES[key];
  if (entry && entry[type]) return entry[type];
  if (!key) return null;
  const title = type === 'install' ? 'АКТ Установки' : 'АКТ Дефектный';
  return `templates/${key}/${title} ${key}.docx`;
}

function downloadVehicleActFile(vehicle, type) {
  const path = getVehicleActPath(vehicle?.plateNumber, type);
  if (!path) {
    alert('У автомобиля не указан госномер.');
    return;
  }

  const encodedPath = path
    .split('/')
    .map(part => encodeURIComponent(part))
    .join('/');

  const link = document.createElement('a');
  link.href = encodedPath;
  link.download = path.split('/').pop();
  document.body.appendChild(link);
  link.click();
  link.remove();
}

  const canEdit = canEditData();
  const adminActions = document.getElementById('vehDetailAdminActions');
  adminActions.classList.toggle('hidden', !canEdit);

  if (canEdit) {
    document.getElementById('vehDetailEditBtn').onclick = () => {
      closeVehicleDetailModal();
      openVehicleModal(v.id);
    };
    document.getElementById('vehDetailDeleteBtn').onclick = async () => {
      const deleted = await deleteVehicle(v.id);
      if (deleted) closeVehicleDetailModal();
    };
  }

  document.getElementById('vehicleDetailModal').classList.remove('hidden');
}



function closeVehicleDetailModal() {
  document.getElementById('vehicleDetailModal').classList.add('hidden');
}

function openVehicleModal(id = null) {
  if (!canEditData()) return;
  const isEdit = id !== null && id !== '';
  document.getElementById('vehicleModalTitle').textContent = isEdit ? 'Редактировать автомобиль' : 'Добавить автомобиль';

  if (isEdit) {
    const v = vehicles.find(x => String(x.id) === String(id));
    if (!v) return;
    document.getElementById('vehId').value = v.id;
    document.getElementById('vehModel').value = v.model;
    document.getElementById('vehVin').value = v.vin;
    document.getElementById('vehPlate').value = v.plateNumber;
    document.getElementById('vehFuelCard').value = formatFuelCard(v.fuelCard);
    document.getElementById('vehYear').value = v.year ?? 2025;
    document.getElementById('vehTanks').value = v.tanksCount ?? 1;
    document.getElementById('vehFuel').value = v.fuelType;
  } else {
    document.getElementById('vehicleForm').reset();
    document.getElementById('vehId').value = '';
    document.getElementById('vehFuelCard').value = '';
    document.getElementById('vehYear').value = 2025;
    document.getElementById('vehTanks').value = 1;
    document.getElementById('vehFuel').value = 'бензин';
  }

  document.getElementById('vehicleModal').classList.remove('hidden');
}

function closeVehicleModal() {
  document.getElementById('vehicleModal').classList.add('hidden');
}

document.getElementById('vehicleForm').addEventListener('submit', async function (e) {
  e.preventDefault();
  if (!canEditData()) return;

  const fuelCardFormatted = formatFuelCard(document.getElementById('vehFuelCard').value);
  const fuelCardDigits = fuelCardFormatted.replace(/\D/g, '');
  if (fuelCardDigits.length !== 16) {
    return alert('Номер топливной карты должен содержать ровно 16 цифр.');
  }

  const idVal = document.getElementById('vehId').value;
  const prevVeh = idVal
    ? vehicles.find(v => String(v.id) === String(idVal))
    : null;

  const payload = {
    model: document.getElementById('vehModel').value.trim(),
    vin: document.getElementById('vehVin').value.trim().toUpperCase(),
    plate_number: document.getElementById('vehPlate').value.trim().toUpperCase(),
    fuel_type: document.getElementById('vehFuel').value,
    fuel_card: fuelCardFormatted,
    year: Math.max(1950, Math.min(2100, Number(document.getElementById('vehYear').value) || 2025)),
    tanks_count: Math.max(1, Math.min(10, Number(document.getElementById('vehTanks').value) || 1))
  };

  const { error } = idVal
    ? await db.from('vehicles').update(payload).eq('id', idVal)
    : await db.from('vehicles').insert(payload);
  if (error) return alert('Ошибка сохранения: ' + error.message);

  await loadData();

  if (prevVeh) {
    const diffs = buildVehicleDiff(prevVeh, payload);
    const details = diffs.length ? ` — ${diffs.join(' • ')}` : ' — без изменений полей';
    await writeAuditLog(
      `Изменил автомобиль «${payload.model}» (${payload.plate_number})${details}`,
      'vehicle',
      idVal
    );
  } else {
    await writeAuditLog(
      `Добавил автомобиль «${payload.model}» (${payload.plate_number}, ${payload.fuel_type}, карта ${payload.fuel_card || '—'})`,
      'vehicle',
      payload.plate_number
    );
  }

  renderStats();
  renderVehicles();
  closeVehicleModal();
});

async function deleteVehicle(id) {
  if (!canEditData()) return false;
  const v = vehicles.find(item => String(item.id) === String(id));
  if (!v) return false;
  if (!(await confirmDeleteWithPin(`автомобиль «${v.model}» (${v.plateNumber})`))) return false;

  const prevVehicles = [...vehicles];
  vehicles = vehicles.filter(item => String(item.id) !== String(id));
  renderStats();
  renderVehicles();

  const { error } = await db.from('vehicles').delete().eq('id', v.id);
  await writeAuditLog(`Удалил автомобиль «${v.model}» (${v.plateNumber})`, 'vehicle', v.id);
  if (error) {
    vehicles = prevVehicles;
    renderStats();
    renderVehicles();
    alert('Ошибка удаления: ' + error.message);
    return false;
  }
  return true;
}

// ==================== МОДАЛКА СОТРУДНИКА ====================
function togglePpeSizeField(type, keepValue = false) {
  const isUniform = type === 'uniform';
  const checkbox = document.getElementById(isUniform ? 'empUniform' : 'empBoots');
  const wrap = document.getElementById(isUniform ? 'empUniformSizeWrap' : 'empBootsSizeWrap');
  const input = document.getElementById(isUniform ? 'empUniformSize' : 'empBootsSize');
  if (!checkbox || !wrap || !input) return;

  const checked = checkbox.checked;
  wrap.classList.toggle('hidden', !checked);
  input.required = checked;
  if (!checked && !keepValue) {
    input.value = '';
  }
}

function openEmployeeModal(id = null) {
  if (!canEditData()) return;
  const isEdit = id !== null && id !== '';
  selectedPhotoFile = null;
  document.getElementById('employeeModalTitle').textContent = isEdit ? 'Редактировать сотрудника' : 'Добавить сотрудника';
  document.getElementById('empPhotoFile').value = '';

  if (isEdit) {
    const emp = employees.find(e => String(e.id) === String(id));
    if (!emp) return;
    document.getElementById('empId').value = emp.id;
    document.getElementById('empName').value = emp.name;
    document.getElementById('empPhone').value = emp.phone;
    document.getElementById('empArrival').value = emp.arrivalDate;
    document.getElementById('empDivision').value = emp.division;
    document.getElementById('empGroup').value = emp.group;
    document.getElementById('empWagon').value = emp.wagonNumber || '';
    document.getElementById('empDaysWorked').value = emp.daysWorked;
    document.getElementById('empUniform').checked = emp.uniform;
    document.getElementById('empUniformSize').value = emp.uniformSize || '';
    document.getElementById('empBoots').checked = emp.boots;
    document.getElementById('empBootsSize').value = emp.bootsSize || '';
    document.getElementById('empHat').checked = emp.hat;
    document.getElementById('empPhotoData').value = emp.photo;
    document.getElementById('photoPreview').src = emp.photo;
    document.getElementById('photoPreviewWrap').classList.remove('hidden');
  } else {
    document.getElementById('employeeForm').reset();
    document.getElementById('empId').value = '';
    document.getElementById('empGroup').value = '';
    document.getElementById('empWagon').value = '';
    document.getElementById('empUniformSize').value = '';
    document.getElementById('empBootsSize').value = '';
    document.getElementById('empPhotoData').value = '';
    document.getElementById('photoPreviewWrap').classList.add('hidden');
  }

  togglePpeSizeField('uniform', isEdit);
  togglePpeSizeField('boots', isEdit);
  const phoneInput = document.getElementById('empPhone');
  if (phoneInput) {
    phoneInput.required = !canManageUsers();
  }
  document.getElementById('employeeModal').classList.remove('hidden');
}

function closeEmployeeModal() {
  document.getElementById('employeeModal').classList.add('hidden');
}

function handlePhotoUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  selectedPhotoFile = file;
  const reader = new FileReader();
  reader.onload = function (ev) {
    document.getElementById('photoPreview').src = ev.target.result;
    document.getElementById('photoPreviewWrap').classList.remove('hidden');
  };
  reader.readAsDataURL(file);
}

document.getElementById('employeeForm').addEventListener('submit', async function (e) {
  e.preventDefault();
  if (!canEditData()) return;

  const idVal = document.getElementById('empId').value;
  const name = document.getElementById('empName').value.trim();
  const division = document.getElementById('empDivision').value;
  const empGroup = document.getElementById('empGroup').value;

  if (!empGroup) {
    alert('Выберите группу сотрудника.');
    return;
  }

  const uniform = document.getElementById('empUniform').checked;
  const boots = document.getElementById('empBoots').checked;
  const uniformSize = uniform ? document.getElementById('empUniformSize').value.trim() : '';
  const bootsSize = boots ? document.getElementById('empBootsSize').value.trim() : '';

  if ((uniform && !uniformSize) || (boots && !bootsSize)) {
    alert('Укажите размер для выбранных СИЗ.');
    return;
  }

  const rawPhone = document.getElementById('empPhone').value.trim();
  const phone = (rawPhone === '+7' || rawPhone === '+7 (') ? '' : rawPhone;

  if (!phone) {
    if (!canManageUsers()) {
      alert('Укажите номер телефона сотрудника.');
      document.getElementById('empPhone').focus();
      return;
    }
    const proceed = await confirmMissingPhoneWarning();
    if (!proceed) {
      document.getElementById('empPhone').focus();
      return;
    }
  }

  let photoUrl = document.getElementById('empPhotoData').value;
  const photoChanged = Boolean(selectedPhotoFile);
  if (selectedPhotoFile) {
    try {
      photoUrl = await uploadIdPhoto(selectedPhotoFile);
    } catch (err) {
      alert('Ошибка загрузки фото в Storage: ' + err.message);
      return;
    }
  }
  if (!photoUrl || photoUrl.startsWith('data:image/svg+xml')) {
    photoUrl = null;
  }

  const payload = {
    name,
    phone: document.getElementById('empPhone').value.trim(),
    arrival_date: document.getElementById('empArrival').value,
    division,
    emp_group: empGroup,
    wagon_number: document.getElementById('empWagon').value.trim(),
    days_worked: Math.max(0, Math.min(31, Number(document.getElementById('empDaysWorked').value) || 0)),
    uniform,
    uniform_size: uniformSize,
    boots,
    boots_size: bootsSize,
    hat: document.getElementById('empHat').checked,
    photo_url: photoUrl,
    updated_at: new Date().toISOString()
  };

  const prevEmp = idVal
    ? employees.find(emp => String(emp.id) === String(idVal))
    : null;

  const query = idVal
    ? db.from('employees').update(payload).eq('id', Number(idVal))
    : db.from('employees').insert(payload);

  const { error } = await query;
  if (error) {
    alert('Ошибка сохранения сотрудника: ' + error.message);
    return;
  }

  selectedPhotoFile = null;
  closeEmployeeModal();
  await loadData();

  if (prevEmp) {
    const diffs = buildEmployeeDiff(prevEmp, payload, photoChanged);
    const details = diffs.length ? ` — ${diffs.join(' • ')}` : ' — без изменений полей';
    await writeAuditLog(
      `Изменил сотрудника «${name}» (${division})${details}`,
      'employee',
      idVal
    );
  } else {
    const ppeSummary = [
      payload.uniform ? `одежда ${payload.uniform_size || '✓'}` : null,
      payload.boots ? `обувь ${payload.boots_size || '✓'}` : null,
      payload.hat ? 'шапка ✓' : null
    ].filter(Boolean).join(', ') || 'СИЗ не выданы';

    await writeAuditLog(
      `Добавил сотрудника «${name}» (${division}, группа: ${empGroup}, вагон: ${payload.wagon_number || '—'}, ${ppeSummary})`,
      'employee',
      name
    );
  }

  renderEmployees();
});

async function deleteEmployee(id) {
  if (!canEditData()) return;
  const emp = employees.find(e => String(e.id) === String(id));
  if (!emp) return;
  if (!(await confirmDeleteWithPin(`сотрудника «${emp.name}»`))) return;

  const prevEmployees = [...employees];
  employees = employees.filter(e => String(e.id) !== String(id));
  renderStats();
  populateWagonFilters();
  renderEmployees();

  const { error } = await db.from('employees').delete().eq('id', emp.id);
  await writeAuditLog(`Удалил сотрудника «${emp.name}»`, 'employee', emp.id);
  if (error) {
    employees = prevEmployees;
    renderStats();
    populateWagonFilters();
    renderEmployees();
    alert('Ошибка удаления: ' + error.message);
  }
}

// ==================== ПРОСМОТР ФОТО ====================
function openPhotoModal(id) {
  const emp = employees.find(e => String(e.id) === String(id));
  if (!emp) return;
  document.getElementById('photoModalTitle').textContent = `${emp.name} — Удостоверение`;
  document.getElementById('photoModalImg').src = emp.photo;
  document.getElementById('photoModal').classList.remove('hidden');
}

function closePhotoModal() {
  document.getElementById('photoModal').classList.add('hidden');
}

// ==================== УПРАВЛЕНИЕ ДОСТУПАМИ ====================
function renderUsers() {
  if (!canManageUsers()) return;
  const sortedUsers = [...users].sort((a, b) => {
    const roleA = normalizeRole(a.role);
    const roleB = normalizeRole(b.role);
    const diff = (ROLE_PRIORITY[roleA] ?? 99) - (ROLE_PRIORITY[roleB] ?? 99);
    if (a.id === currentUser?.id) return -1;
    if (b.id === currentUser?.id) return 1;
    if (diff !== 0) return diff;
    return String(a.id || '').localeCompare(String(b.id || ''), 'ru', { numeric: true });
  });

  const tbody = document.getElementById('usersTableBody');
  tbody.innerHTML = sortedUsers.map(u => {
    const role = normalizeRole(u.role);
    const isSelf = u.id === currentUser.id;
    const badgeClass =
      role === 'head_admin'
        ? 'bg-sky-100 text-sky-900 border border-sky-200'
        : role === 'admin'
          ? 'bg-indigo-50 text-indigo-800 border border-indigo-200'
          : role === 'safety_officer'
            ? 'bg-amber-50 text-amber-800 border border-amber-200'
            : 'bg-slate-100 text-slate-700 border border-slate-200';

    return `
      <tr class="hover:bg-sky-50/40 transition">
        <td class="py-3.5 px-4 font-mono font-bold text-[#1e334a]">${escapeHtml(u.id)}</td>
        <td class="py-3.5 px-4 font-mono text-xs text-[#5b7694]">${escapeHtml(u.password)}</td>
        <td class="py-3.5 px-4 font-semibold text-[#1e334a]">${escapeHtml(u.name)}</td>
        <td class="py-3.5 px-4"><span class="inline-flex px-2 py-0.5 rounded-md text-xs font-bold ${badgeClass}">${escapeHtml(getRoleLabel(role))}</span></td>
        <td class="py-3.5 px-4 text-right whitespace-nowrap">
          <button onclick="openUserModal('${u.id}')" class="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#eef4fa] hover:bg-[#dfeaf5] text-[#1e334a] mr-1 cursor-pointer">Изм.</button>
          ${isSelf ? '' : `<button onclick="deleteUser('${u.id}')" class="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer">Уд.</button>`}
        </td>
      </tr>
    `;
  }).join('');
}

function openUserModal(originalId = null) {
  if (!canManageUsers()) return;
  document.getElementById('userModalTitle').textContent = originalId ? 'Редактировать доступ' : 'Выдать новый доступ';
  document.getElementById('editUserOriginalId').value = originalId || '';

  if (originalId) {
    const u = users.find(x => x.id === originalId);
    if (!u) return;
    document.getElementById('userIdInput').value = u.id;
    document.getElementById('userPassInput').value = u.password;
    document.getElementById('userNameInput').value = u.name;
    document.getElementById('userRoleInput').value = normalizeRole(u.role);
  } else {
    document.getElementById('userForm').reset();
    document.getElementById('userRoleInput').value = 'viewer';
  }

  document.getElementById('userModal').classList.remove('hidden');
}

function closeUserModal() {
  document.getElementById('userModal').classList.add('hidden');
}

function generateRandomId() {
  const num = Math.floor(100 + Math.random() * 900);
  document.getElementById('userIdInput').value = `SP-${num}`;
}

function generateRandomPassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let pass = '';
  for (let i = 0; i < 8; i++) pass += chars[Math.floor(Math.random() * chars.length)];
  document.getElementById('userPassInput').value = pass;
}

document.getElementById('userForm').addEventListener('submit', async function (e) {
  e.preventDefault();
  if (!canManageUsers()) return;

  const originalId = document.getElementById('editUserOriginalId').value;
  const prevUser = originalId
    ? users.find(u => u.id === originalId)
    : null;

  const newUser = {
    id: document.getElementById('userIdInput').value.trim(),
    password: document.getElementById('userPassInput').value.trim(),
    name: document.getElementById('userNameInput').value.trim(),
    role: normalizeRole(document.getElementById('userRoleInput').value)
  };

  if (originalId) {
    const { error } = await db.from('app_users').update(newUser).eq('id', originalId);
    if (error) {
      alert('Ошибка обновления доступа: ' + error.message);
      return;
    }
    if (currentUser.id === originalId) {
      currentUser = newUser;
      localStorage.setItem(SESSION_KEY, JSON.stringify(currentUser));
    }
  } else {
    if (users.some(u => u.id === newUser.id)) {
      alert('Пользователь с таким ID уже существует!');
      return;
    }
    const { error } = await db.from('app_users').insert(newUser);
    if (error) {
      alert('Ошибка создания доступа: ' + error.message);
      return;
    }
  }

  closeUserModal();
  await loadData();

  if (prevUser) {
    const diffs = buildUserDiff(prevUser, newUser);
    const details = diffs.length ? ` — ${diffs.join(' • ')}` : ' — без изменений полей';
    await writeAuditLog(`Изменил доступ «${newUser.id}»${details}`, 'user', newUser.id);
  } else {
    await writeAuditLog(
      `Выдал доступ «${newUser.id}» (${newUser.name}, роль: ${getRoleLabel(newUser.role)})`,
      'user',
      newUser.id
    );
  }

  renderUsers();
});

async function deleteUser(id) {
  if (!canManageUsers()) return;
  if (id === currentUser.id) {
    alert('Нельзя удалить собственный аккаунт.');
    return;
  }
  if (!confirm(`Удалить доступ для ID "${id}"?`)) return;
  const { error } = await db.from('app_users').delete().eq('id', id);
  await writeAuditLog(`Удалил доступ «${id}»`, 'user', id);
  if (error) {
    alert('Ошибка удаления доступа: ' + error.message);
    return;
  }
  await loadData();
  renderUsers();
}

async function startApp() {
  await loadData();
  initApp();
}

// Автоформатирование номера телефона: +7 (701) 000 00 00
function formatKzPhone(value) {
  let digits = value.replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('8') || digits.startsWith('7')) {
    digits = digits.slice(1);
  }
  digits = digits.slice(0, 10);

  let result = '+7';
  if (digits.length > 0) result += ' (' + digits.slice(0, 3);
  if (digits.length >= 3) result += ')';
  if (digits.length > 3) result += ' ' + digits.slice(3, 6);
  if (digits.length > 6) result += ' ' + digits.slice(6, 8);
  if (digits.length > 8) result += ' ' + digits.slice(8, 10);

  return result;
}

const empPhoneInput = document.getElementById('empPhone');
if (empPhoneInput) {
  empPhoneInput.addEventListener('input', function () {
    this.value = formatKzPhone(this.value);
  });

  empPhoneInput.addEventListener('focus', function () {
    if (!this.value) this.value = '+7 (';
  });

  empPhoneInput.addEventListener('blur', function () {
    if (this.value === '+7 (' || this.value === '+7') this.value = '';
  });
}

// Автоформатирование номера топливной карты: 0000 0000 0000 0000
function formatFuelCard(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

const vehFuelCardInput = document.getElementById('vehFuelCard');
if (vehFuelCardInput) {
  vehFuelCardInput.addEventListener('input', function () {
    this.value = formatFuelCard(this.value);
  });
  vehFuelCardInput.addEventListener('paste', function (e) {
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData)?.getData('text') || '';
    this.value = formatFuelCard(text);
  });
}

// ==================== PIN-МОДАЛКА ====================
function getPinInputs() {
  return [...document.querySelectorAll('#pinInputsWrap .pin-digit')];
}

function setPinError(visible, message = 'Неверный PIN-код. Попробуйте ещё раз.') {
  const errEl = document.getElementById('pinError');
  const inputs = getPinInputs();
  if (!errEl) return;
  errEl.textContent = message;
  errEl.classList.toggle('hidden', !visible);
  inputs.forEach(input => {
    input.classList.toggle('border-rose-400', visible);
    input.classList.toggle('bg-rose-50/50', visible);
  });
}

function triggerPinAnimation(className) {
  const card = document.getElementById('pinCard');
  if (!card) return;
  card.classList.remove('pin-shake', 'pin-success');
  void card.offsetWidth;
  card.classList.add(className);
}

function setPinSuccessState(active) {
  const inputs = getPinInputs();
  inputs.forEach(input => {
    input.classList.toggle('border-emerald-500', active);
    input.classList.toggle('bg-emerald-50/70', active);
    input.classList.toggle('text-emerald-800', active);
  });
}

function requestPinModal(targetLabel, expectedPin = DELETE_PIN) {
  return new Promise(resolve => {
    if (pinModalResolver) {
      pinModalResolver(false);
    }

    let settled = false;
    let isChecking = false;

    const modal = document.getElementById('pinModal');
    const targetEl = document.getElementById('pinModalTarget');
    const form = document.getElementById('pinForm');
    const inputs = getPinInputs();

    const cleanup = (result) => {
      if (settled) return;
      settled = true;
      pinModalResolver = null;
      form.removeEventListener('submit', onSubmit);
      inputs.forEach(input => {
        input.removeEventListener('input', input._pinInputHandler);
        input.removeEventListener('keydown', input._pinKeyHandler);
        input.removeEventListener('paste', input._pinPasteHandler);
        delete input._pinInputHandler;
        delete input._pinKeyHandler;
        delete input._pinPasteHandler;
      });
      setPinSuccessState(false);
      setPinError(false);
      modal.classList.add('hidden');
      resolve(result);
    };

    pinModalResolver = (val) => cleanup(Boolean(val));

    const submitCode = async (code) => {
      if (isChecking || settled) return;
      if (code.length < inputs.length) {
        setPinError(true, 'Введите все 4 цифры PIN-кода.');
        triggerPinAnimation('pin-shake');
        return;
      }

      if (code !== expectedPin) {
        isChecking = true;
        setPinError(true, 'Неверный PIN-код. Попробуйте ещё раз.');
        triggerPinAnimation('pin-shake');
        inputs.forEach(el => { el.value = ''; });
        requestAnimationFrame(() => {
          inputs[0]?.focus();
          isChecking = false;
        });
        return;
      }

      isChecking = true;
      setPinError(false);
      setPinSuccessState(true);
      triggerPinAnimation('pin-success');
      await new Promise(r => setTimeout(r, 340));
      cleanup(true);
    };

    function onSubmit(e) {
      e.preventDefault();
      const code = inputs.map(el => el.value).join('');
      submitCode(code);
    }

    inputs.forEach((input, idx) => {
      input._pinInputHandler = () => {
        input.value = input.value.replace(/\D/g, '').slice(0, 1);
        setPinError(false);
        if (input.value && idx < inputs.length - 1) {
          inputs[idx + 1].focus();
        }
        const code = inputs.map(el => el.value).join('');
        if (code.length === inputs.length) {
          submitCode(code);
        }
      };

      input._pinKeyHandler = (e) => {
        if (e.key === 'Backspace' && !input.value && idx > 0) {
          inputs[idx - 1].focus();
        } else if (e.key === 'Escape') {
          cleanup(false);
        }
      };

      input._pinPasteHandler = (e) => {
        e.preventDefault();
        const digits = (e.clipboardData || window.clipboardData)
          ?.getData('text')
          .replace(/\D/g, '')
          .slice(0, inputs.length) || '';
        if (!digits) return;
        inputs.forEach((el, i) => { el.value = digits[i] || ''; });
        const nextIdx = Math.min(digits.length, inputs.length - 1);
        inputs[nextIdx]?.focus();
        if (digits.length === inputs.length) {
          submitCode(digits);
        }
      };

      input.addEventListener('input', input._pinInputHandler);
      input.addEventListener('keydown', input._pinKeyHandler);
      input.addEventListener('paste', input._pinPasteHandler);
    });

    form.addEventListener('submit', onSubmit);

    if (targetEl) targetEl.textContent = `Подтвердите удаление: ${targetLabel}`;
    setPinError(false);
    setPinSuccessState(false);
    inputs.forEach(input => { input.value = ''; });
    modal.classList.remove('hidden');
    requestAnimationFrame(() => inputs[0]?.focus());
  });
}

async function confirmDeleteWithPin(targetLabel) {
  if (!canEditData()) return false;
  const role = normalizeRole(currentUser?.role);
  if (role === 'head_admin') {
    return confirm(`Удалить ${targetLabel}?`);
  }
  return requestPinModal(targetLabel, DELETE_PIN);
}

function resolvePinModal(value) {
  const resolver = pinModalResolver;
  if (resolver) {
    resolver(Boolean(value));
  } else {
    const modal = document.getElementById('pinModal');
    if (modal) modal.classList.add('hidden');
    setPinError(false);
  }
}

function confirmMissingPhoneWarning() {
  return new Promise(resolve => {
    if (phoneWarnResolver) phoneWarnResolver(false);
    phoneWarnResolver = resolve;
    document.getElementById('phoneWarnModal')?.classList.remove('hidden');
  });
}

function resolvePhoneWarnModal(confirmed) {
  const resolver = phoneWarnResolver;
  phoneWarnResolver = null;
  document.getElementById('phoneWarnModal')?.classList.add('hidden');
  if (resolver) resolver(Boolean(confirmed));
}

// ==================== REALTIME ====================
function subscribeRealtime() {
  if (realtimeChannel) return;
  realtimeChannel = db
    .channel('samga-realtime')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'employees' }, async () => {
      await loadData();
      renderStats();
      populateWagonFilters();
      renderEmployees();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'vehicles' }, async () => {
      await loadData();
      renderStats();
      if (canViewVehicles()) renderVehicles();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'app_users' }, async () => {
      await loadData();
      if (canManageUsers()) renderUsers();
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'audit_logs' }, payload => {
      if (!canManageUsers() || !payload.new) return;
      auditLogs = [payload.new, ...auditLogs.filter(r => r.id !== payload.new.id)].slice(0, 300);
      if (activeTab === 'logs') renderLogs();
    })
    .subscribe();
}

// ==================== ACTION LOGS ====================

function formatLogTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

function formatLogActionHtml(actionText) {
  const parts = String(actionText || '').split(' — ');
  if (parts.length === 1) return escapeHtml(parts[0]);
  const title = escapeHtml(parts[0]);
  const diffItems = parts.slice(1).join(' — ').split(' • ').filter(Boolean);
  return `
    <div class="font-medium text-[#1e334a]">${title}</div>
    <div class="mt-1 flex flex-wrap gap-1.5">
      ${diffItems.map(item => `
        <span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono bg-[#f4f8fc] text-[#2c4966] border border-[#d8e3ef]">
          ${escapeHtml(item)}
        </span>
      `).join('')}
    </div>
  `;
}

function renderLogs() {
  if (!canManageUsers()) return;
  const q = (document.getElementById('logSearchInput')?.value || '').trim().toLowerCase();
  const list = auditLogs.filter(row => {
    if (!q) return true;
    return (
      String(row.user_id || '').toLowerCase().includes(q) ||
      String(row.user_name || '').toLowerCase().includes(q) ||
      String(row.action || '').toLowerCase().includes(q)
    );
  });

  document.getElementById('logsEmptyState')?.classList.toggle('hidden', list.length > 0);
  const tbody = document.getElementById('logsTableBody');
  if (!tbody) return;

  tbody.innerHTML = list.map(row => `
    <tr class="hover:bg-sky-50/40 transition">
      <td class="py-3.5 px-4 font-mono font-bold text-[#1e334a] whitespace-nowrap">
        ${escapeHtml(row.user_id)}
        ${row.user_name ? `<span class="ml-1.5 font-sans font-normal text-xs text-[#5b7694]">(${escapeHtml(row.user_name)})</span>` : ''}
      </td>
      <td class="py-3.5 px-4 font-mono text-xs text-[#4a6582] whitespace-nowrap">${escapeHtml(formatLogTime(row.created_at))}</td>
      <td class="py-3.5 px-4 text-[#1e334a]">${formatLogActionHtml(row.action)}</td>
    </tr>
  `).join('');
}

async function refreshLogs() {
  await loadAuditLogs();
  renderLogs();
}

startApp();