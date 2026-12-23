const SUPABASE_URL = 'https://arwwweberbnerjdxxutm.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_BbudDq25XylcsTIVm1UdcQ_Bq0rr9gt';
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const SESSION_KEY = 'samga_session_v1';

let users = [];
let employees = [];
let currentUser = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
let viewMode = 'table';
let selectedPhotoFile = null;

function createIdPlaceholder(name, division) {
  const color = division === 'SAMGA' ? '#7dd3fc' : '#93c5fd';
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
      <text x="16" y="28" fill="${color}" font-family="Arial, sans-serif" font-size="14" font-weight="bold">УДОСТОВЕРЕНИЕ • ${division}</text>
      <circle cx="56" cy="112" r="28" fill="#cbd5e1"/>
      <text x="56" y="119" text-anchor="middle" fill="#334155" font-family="Arial, sans-serif" font-size="18" font-weight="bold">${initials}</text>
      <rect x="100" y="92" width="180" height="12" rx="6" fill="#cbd5e1"/>
      <rect x="100" y="114" width="140" height="10" rx="5" fill="#e2e8f0"/>
      <rect x="100" y="134" width="110" height="10" rx="5" fill="#e2e8f0"/>
      <text x="16" y="182" fill="#64748b" font-family="Arial, sans-serif" font-size="11">${name}</text>
    </svg>
  `;
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

// Загрузка пользователей и сотрудников из БД
async function loadData() {
  const [{ data: uData, error: uErr }, { data: eData, error: eErr }] = await Promise.all([
    db.from('app_users').select('*'),
    db.from('employees').select('*').order('id', { ascending: false })
  ]);

  if (uErr) console.error('Ошибка загрузки app_users:', uErr);
  if (eErr) console.error('Ошибка загрузки employees:', eErr);

  users = uData || [];
  employees = (eData || []).map(e => ({
    id: e.id,
    name: e.name,
    phone: e.phone,
    arrivalDate: e.arrival_date,
    division: e.division,
    group: e.emp_group,
    daysWorked: e.days_worked,
    uniform: e.uniform,
    boots: e.boots,
    hat: e.hat,
    photo: e.photo_url || createIdPlaceholder(e.name, e.division)
  }));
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

function quickLogin(id, pass) {
  document.getElementById('loginId').value = id;
  document.getElementById('loginPassword').value = pass;
  attemptLogin(id, pass);
}

function attemptLogin(id, pass) {
  const errEl = document.getElementById('loginError');
  const found = users.find(u => u.id === id && u.password === pass);
  if (!found) {
    errEl.textContent = 'Неверный ID или пароль (или не загрузилась таблица app_users).';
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
  if (currentUser && !users.some(u => u.id === currentUser.id)) {
    currentUser = null;
    localStorage.removeItem(SESSION_KEY);
  }

  if (!currentUser) {
    document.getElementById('loginView').classList.remove('hidden');
    document.getElementById('appView').classList.add('hidden');
    return;
  }

  document.getElementById('loginView').classList.add('hidden');
  document.getElementById('appView').classList.remove('hidden');

  const isAdmin = currentUser.role === 'admin';
  document.getElementById('currentUserName').textContent = currentUser.name;
  document.getElementById('currentUserRole').textContent = isAdmin ? 'Администратор' : 'Наблюдатель';

  document.getElementById('tabUsers').classList.toggle('hidden', !isAdmin);
  document.getElementById('addEmployeeBtn').classList.toggle('hidden', !isAdmin);
  document.getElementById('actionsHeader').classList.toggle('hidden', !isAdmin);

  switchTab('monitoring');
  setViewMode(viewMode);
  if (isAdmin) renderUsers();
}

function switchTab(tab) {
  const isMon = tab === 'monitoring';
  document.getElementById('monitoringSection').classList.toggle('hidden', !isMon);
  document.getElementById('usersSection').classList.toggle('hidden', isMon);
  document.getElementById('tabMonitoring').classList.toggle('active', isMon);
  document.getElementById('tabUsers').classList.toggle('active', !isMon);
}

function setViewMode(mode) {
  viewMode = mode;
  const isTable = mode === 'table';
  document.getElementById('viewTableBtn').className = isTable
    ? 'px-3 py-1.5 text-xs font-semibold bg-[#3b6998] text-white cursor-pointer'
    : 'px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-sky-50 cursor-pointer';
  document.getElementById('viewCardsBtn').className = !isTable
    ? 'px-3 py-1.5 text-xs font-semibold bg-[#3b6998] text-white cursor-pointer'
    : 'px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-sky-50 cursor-pointer';
  renderEmployees();
}

// ==================== СОТРУДНИКИ ====================
function getFilteredEmployees() {
  const q = document.getElementById('searchInput').value.trim().toLowerCase();
  const div = document.getElementById('filterDivision').value;
  const grp = document.getElementById('filterGroup').value;
  const ppe = document.getElementById('filterPpe').value;

  return employees.filter(emp => {
    const matchSearch = !q || emp.name.toLowerCase().includes(q) || emp.phone.toLowerCase().includes(q);
    const matchDiv = div === 'ALL' || emp.division === div;
    const matchGrp = grp === 'ALL' || emp.group === grp;
    const isFull = emp.uniform && emp.boots && emp.hat;
    const matchPpe = ppe === 'ALL' || (ppe === 'FULL' ? isFull : !isFull);
    return matchSearch && matchDiv && matchGrp && matchPpe;
  });
}

function updateKpi() {
  const total = employees.length;
  const samga = employees.filter(e => e.division === 'SAMGA').length;
  const azimut = employees.filter(e => e.division === 'AZIMUT').length;
  const fullPpe = employees.filter(e => e.uniform && e.boots && e.hat).length;
  const avgDays = total
    ? (employees.reduce((s, e) => s + Number(e.daysWorked || 0), 0) / total).toFixed(1)
    : 0;

  document.getElementById('kpiTotal').textContent = total;
  document.getElementById('kpiSamga').textContent = samga;
  document.getElementById('kpiAzimut').textContent = azimut;
  document.getElementById('kpiFullPpe').textContent = fullPpe;
  document.getElementById('kpiAvgDays').textContent = avgDays;
}

function ppeBadge(label, ok) {
  return ok
    ? `<span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">${label}: ✓</span>`
    : `<span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-600 border border-rose-200">${label}: ✕</span>`;
}

function renderEmployees() {
  updateKpi();
  const list = getFilteredEmployees();
  const isAdmin = currentUser && currentUser.role === 'admin';

  document.getElementById('emptyState').classList.toggle('hidden', list.length > 0);
  document.getElementById('tableContainer').classList.toggle('hidden', list.length === 0 || viewMode !== 'table');
  document.getElementById('cardsContainer').classList.toggle('hidden', list.length === 0 || viewMode !== 'cards');

  const tbody = document.getElementById('employeeTableBody');
  tbody.innerHTML = list.map(emp => {
    const divClass = emp.division === 'SAMGA'
      ? 'bg-sky-50 text-sky-800 border-sky-200'
      : 'bg-indigo-50/80 text-indigo-800 border-indigo-200';
    return `
      <tr class="hover:bg-sky-50/40 transition">
        <td class="py-3 px-4">
          <div class="flex items-center gap-3">
            <img src="${emp.photo}" alt="ID" onclick="openPhotoModal('${emp.id}')"
              class="w-14 h-9 rounded-lg object-cover border border-slate-200 cursor-pointer hover:opacity-80 shrink-0" title="Нажмите для увеличения" />
            <div class="font-semibold text-slate-900">${emp.name}</div>
          </div>
        </td>
        <td class="py-3 px-4 text-slate-600 whitespace-nowrap">${emp.phone}</td>
        <td class="py-3 px-4">
          <span class="inline-flex px-2 py-0.5 rounded-md text-xs font-bold border ${divClass}">${emp.division}</span>
          <div class="text-xs text-slate-500 mt-0.5">${emp.group}</div>
        </td>
        <td class="py-3 px-4 text-slate-600 whitespace-nowrap">${emp.arrivalDate}</td>
        <td class="py-3 px-4">
          <div class="flex items-center gap-2">
            ${isAdmin ? `<button onclick="changeDays(${emp.id}, -1)" class="w-6 h-6 rounded bg-slate-200 hover:bg-slate-300 font-bold text-xs cursor-pointer">-</button>` : ''}
            <span class="font-bold text-slate-900 min-w-[2.2rem] text-center">${emp.daysWorked} дн.</span>
            ${isAdmin ? `<button onclick="changeDays(${emp.id}, 1)" class="w-6 h-6 rounded bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold text-xs cursor-pointer">+</button>` : ''}
          </div>
        </td>
        <td class="py-3 px-4">
          <div class="flex flex-wrap gap-1">
            ${ppeBadge('Одежда', emp.uniform)}
            ${ppeBadge('Обувь', emp.boots)}
            ${ppeBadge('Шапка', emp.hat)}
          </div>
        </td>
        ${isAdmin ? `
        <td class="py-3 px-4 text-right whitespace-nowrap">
          <button onclick="openEmployeeModal(${emp.id})" class="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 mr-1 cursor-pointer">Изм.</button>
          <button onclick="deleteEmployee(${emp.id})" class="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer">Уд.</button>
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
      <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col gap-3">
        <div class="flex items-start gap-3">
          <img src="${emp.photo}" alt="ID" onclick="openPhotoModal('${emp.id}')"
            class="w-20 h-14 rounded-xl object-cover border border-slate-200 cursor-pointer shrink-0" />
          <div class="min-w-0">
            <h4 class="font-bold text-slate-900 text-sm truncate">${emp.name}</h4>
            <p class="text-xs text-slate-500">${emp.phone}</p>
            <span class="inline-flex mt-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${divClass}">${emp.division}</span>
          </div>
        </div>
        <div class="text-xs text-slate-600 space-y-1 bg-slate-50 rounded-xl p-3">
          <div><span class="font-semibold">Группа:</span> ${emp.group}</div>
          <div><span class="font-semibold">Прибытие:</span> ${emp.arrivalDate}</div>
          <div class="flex items-center justify-between pt-1">
            <span class="font-semibold">Отработано в месяце:</span>
            <div class="flex items-center gap-1.5">
              ${isAdmin ? `<button onclick="changeDays(${emp.id}, -1)" class="w-6 h-6 rounded bg-slate-200 font-bold cursor-pointer">-</button>` : ''}
              <span class="font-bold text-slate-900">${emp.daysWorked} дн.</span>
              ${isAdmin ? `<button onclick="changeDays(${emp.id}, 1)" class="w-6 h-6 rounded bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold text-xs cursor-pointer">+</button>` : ''}
            </div>
          </div>
        </div>
        <div class="flex flex-wrap gap-1">
          ${ppeBadge('Одежда', emp.uniform)}
          ${ppeBadge('Обувь', emp.boots)}
          ${ppeBadge('Шапка', emp.hat)}
        </div>
        ${isAdmin ? `
        <div class="flex gap-2 pt-2 border-t border-slate-100">
          <button onclick="openEmployeeModal(${emp.id})" class="flex-1 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer">Редактировать</button>
          <button onclick="deleteEmployee(${emp.id})" class="py-1.5 px-3 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer">Удалить</button>
        </div>` : ''}
      </div>
    `;
  }).join('');
}

async function changeDays(id, delta) {
  const emp = employees.find(e => e.id === id);
  if (!emp) return;
  const nextDays = Math.max(0, Math.min(31, Number(emp.daysWorked) + delta));
  const { error } = await db
    .from('employees')
    .update({ days_worked: nextDays, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) {
    alert('Ошибка сохранения дней: ' + error.message);
    return;
  }
  emp.daysWorked = nextDays;
  renderEmployees();
}

// ==================== МОДАЛКА СОТРУДНИКА ====================
function openEmployeeModal(id = null) {
  const isEdit = id !== null;
  selectedPhotoFile = null;
  document.getElementById('employeeModalTitle').textContent = isEdit ? 'Редактировать сотрудника' : 'Добавить сотрудника';
  document.getElementById('empPhotoFile').value = '';

  if (isEdit) {
    const emp = employees.find(e => e.id === id);
    document.getElementById('empId').value = emp.id;
    document.getElementById('empName').value = emp.name;
    document.getElementById('empPhone').value = emp.phone;
    document.getElementById('empArrival').value = emp.arrivalDate;
    document.getElementById('empDivision').value = emp.division;
    document.getElementById('empGroup').value = emp.group;
    document.getElementById('empDaysWorked').value = emp.daysWorked;
    document.getElementById('empUniform').checked = emp.uniform;
    document.getElementById('empBoots').checked = emp.boots;
    document.getElementById('empHat').checked = emp.hat;
    document.getElementById('empPhotoData').value = emp.photo;
    document.getElementById('photoPreview').src = emp.photo;
    document.getElementById('photoPreviewWrap').classList.remove('hidden');
  } else {
    document.getElementById('employeeForm').reset();
    document.getElementById('empId').value = '';
    document.getElementById('empPhotoData').value = '';
    document.getElementById('photoPreviewWrap').classList.add('hidden');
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
  const idVal = document.getElementById('empId').value;
  const name = document.getElementById('empName').value.trim();
  const division = document.getElementById('empDivision').value;

  let photoUrl = document.getElementById('empPhotoData').value;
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
    emp_group: document.getElementById('empGroup').value,
    days_worked: Math.max(0, Math.min(31, Number(document.getElementById('empDaysWorked').value) || 0)),
    uniform: document.getElementById('empUniform').checked,
    boots: document.getElementById('empBoots').checked,
    hat: document.getElementById('empHat').checked,
    photo_url: photoUrl,
    updated_at: new Date().toISOString()
  };

  const query = idVal
    ? db.from('employees').update(payload).eq('id', Number(idVal))
    : db.from('employees').insert(payload);

  const { error } = await query;
  if (error) {
    alert('Ошибка сохранения сотрудника: ' + error.message);
    return;
  }

  closeEmployeeModal();
  await loadData();
  renderEmployees();
});

async function deleteEmployee(id) {
  if (!confirm('Удалить этого сотрудника из системы?')) return;
  const { error } = await db.from('employees').delete().eq('id', id);
  if (error) {
    alert('Ошибка удаления: ' + error.message);
    return;
  }
  await loadData();
  renderEmployees();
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
  const tbody = document.getElementById('usersTableBody');
  tbody.innerHTML = users.map(u => `
    <tr class="hover:bg-sky-50/40 transition">
      <td class="py-3 px-4 font-bold text-slate-900">${u.id}</td>
      <td class="py-3 px-4 font-mono text-slate-600">${u.password}</td>
      <td class="py-3 px-4 text-slate-700">${u.name}</td>
      <td class="py-3 px-4">
        <span class="inline-flex px-2 py-0.5 rounded-md text-xs font-bold ${u.role === 'admin' ? 'bg-sky-100 text-sky-900 border border-sky-200' : 'bg-slate-100 text-slate-700 border border-slate-200'}">
          ${u.role === 'admin' ? 'Администратор' : 'Наблюдатель'}
        </span>
      </td>
      <td class="py-3 px-4 text-right whitespace-nowrap">
        <button onclick="openUserModal('${u.id}')" class="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 mr-1 cursor-pointer">Изм.</button>
        ${u.id !== currentUser.id ? `<button onclick="deleteUser('${u.id}')" class="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer">Уд.</button>` : ''}
      </td>
    </tr>
  `).join('');
}

function openUserModal(originalId = null) {
  document.getElementById('userModalTitle').textContent = originalId ? 'Редактировать доступ' : 'Выдать новый доступ';
  document.getElementById('editUserOriginalId').value = originalId || '';

  if (originalId) {
    const u = users.find(x => x.id === originalId);
    document.getElementById('userIdInput').value = u.id;
    document.getElementById('userPassInput').value = u.password;
    document.getElementById('userNameInput').value = u.name;
    document.getElementById('userRoleInput').value = u.role;
  } else {
    document.getElementById('userForm').reset();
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
  const originalId = document.getElementById('editUserOriginalId').value;
  const newUser = {
    id: document.getElementById('userIdInput').value.trim(),
    password: document.getElementById('userPassInput').value.trim(),
    name: document.getElementById('userNameInput').value.trim(),
    role: document.getElementById('userRoleInput').value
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
  renderUsers();
});

async function deleteUser(id) {
  if (!confirm(`Удалить доступ для ID "${id}"?`)) return;
  const { error } = await db.from('app_users').delete().eq('id', id);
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

startApp();
