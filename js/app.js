async function loadPartials() {
  const main = document.getElementById('appMain');
  const modalsRoot = document.getElementById('modalsRoot');
  const sections = ['employees', 'vehicles', 'timesheet', 'users', 'logs'];

  const sectionHtml = await Promise.all(
    sections.map(name => fetch(`partials/${name}.html`).then(r => r.text()))
  );
  main.innerHTML = sectionHtml.join('\n');
  modalsRoot.innerHTML = await fetch('partials/modals.html').then(r => r.text());
}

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
    position: e.position || '',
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

function renderStats() {
  updateKpi();
  updateVehicleKpi();
}

function initLoginHeaderGlow() {
  const header = document.querySelector('.login-header-glow');
  if (!header) return;

  let rafId = null;
  let nextX = 0;
  let nextY = 0;

  const updateGlow = () => {
    header.style.setProperty('--glow-x', `${nextX}px`);
    header.style.setProperty('--glow-y', `${nextY}px`);
    rafId = null;
  };

  header.addEventListener('pointerenter', (e) => {
    const rect = header.getBoundingClientRect();
    nextX = e.clientX - rect.left;
    nextY = e.clientY - rect.top;
    updateGlow();
    header.style.setProperty('--glow-opacity', '1');
  });

  header.addEventListener('pointermove', (e) => {
    const rect = header.getBoundingClientRect();
    nextX = e.clientX - rect.left;
    nextY = e.clientY - rect.top;
    if (!rafId) {
      rafId = requestAnimationFrame(updateGlow);
    }
  });

  header.addEventListener('pointerleave', () => {
    header.style.setProperty('--glow-opacity', '0');
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  });
}

document.addEventListener('DOMContentLoaded', initLoginHeaderGlow);

function setLoginButtonLoading(isLoading, loadingText = 'Входим...') {
  const btn = document.getElementById('loginSubmitBtn');
  if (!btn) return;

  const label = btn.querySelector('.btn-label');
  if (label && !btn.dataset.defaultLabel) {
    btn.dataset.defaultLabel = label.textContent.trim();
  }

  btn.disabled = isLoading;
  btn.setAttribute('aria-busy', String(isLoading));
  btn.classList.toggle('is-loading', isLoading);

  if (label) {
    label.textContent = isLoading ? loadingText : (btn.dataset.defaultLabel || 'Войти в систему');
  }
}

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function attemptLogin(id, pass) {
  const errEl = document.getElementById('loginError');

  // Даём браузеру отрисовать состояние загрузки и выдерживаем короткую паузу
  await delay(400);

  if (!Array.isArray(users) || users.length === 0) {
    await loadData();
  }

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
  setLoginButtonLoading(false);
  document.getElementById('appView').classList.add('hidden');
  document.getElementById('loginView').classList.remove('hidden');
}

function switchTab(tab) {
  // Секции
  document.getElementById('monitoringSection')?.classList.toggle('hidden', tab !== 'monitoring');
  document.getElementById('vehiclesSection')?.classList.toggle('hidden', tab !== 'vehicles');
  document.getElementById('timesheetSection')?.classList.toggle('hidden', tab !== 'timesheet');
  document.getElementById('usersSection')?.classList.toggle('hidden', tab !== 'users');
  document.getElementById('logsSection')?.classList.toggle('hidden', tab !== 'logs');

  // Подсветка активной кнопки (белый фон через класс .active)
  document.getElementById('tabMonitoring')?.classList.toggle('active', tab === 'monitoring');
  document.getElementById('tabVehicles')?.classList.toggle('active', tab === 'vehicles');
  document.getElementById('tabTimesheet')?.classList.toggle('active', tab === 'timesheet');
  document.getElementById('tabUsers')?.classList.toggle('active', tab === 'users');
  document.getElementById('tabLogs')?.classList.toggle('active', tab === 'logs');

  // Отрисовка нужной вкладки
  if (tab === 'monitoring' && typeof renderEmployees === 'function') renderEmployees();
  if (tab === 'vehicles' && typeof renderVehicles === 'function') renderVehicles();
  if (tab === 'timesheet' && typeof renderTimesheet === 'function') renderTimesheet();
  if (tab === 'users' && typeof renderUsers === 'function') renderUsers();
  if (tab === 'logs' && typeof renderLogs === 'function') renderLogs();

  if (tab === 'logs') {
    if (typeof refreshLogs === 'function') refreshLogs();
    else if (typeof renderLogs === 'function') renderLogs();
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
    .on('postgres_changes', { event: '*', schema: 'public', table: 'timesheet_entries' }, async payload => {
      const row = payload.new || payload.old;
      if (!row) return;

      const periodKey = `${row.division}_${row.year}_${row.month}`;
      if (!tsStore[periodKey]) tsStore[periodKey] = {};

      if (payload.eventType === 'DELETE') {
        delete tsStore[periodKey][String(row.employee_id)];
      } else {
        tsStore[periodKey][String(row.employee_id)] = {
          marks: payload.new.marks || {},
          note: payload.new.note || ''
        };
      }

      saveTimesheetStore();
      if (activeTab === 'timesheet' && typeof renderTimesheet === 'function') {
        renderTimesheet();
      }
    })
    .subscribe();
}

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
    setLoginButtonLoading(false);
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

  if (canManage) {
    renderUsers();
    loadAuditLogs().then(() => {
      if (activeTab === 'logs') renderLogs();
    });
  }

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

async function startApp() {
  await loadPartials();
  bindEmployeeEvents();
  bindVehicleEvents();
  bindUserEvents();

  document.getElementById('loginForm')?.addEventListener('submit', async function (e) {
    e.preventDefault();
    const id = document.getElementById('loginId').value.trim();
    const pass = document.getElementById('loginPassword').value.trim();

    setLoginButtonLoading(true, 'Входим...');
    try {
      await attemptLogin(id, pass);
    } catch (err) {
      console.error('Ошибка входа:', err);
      const errEl = document.getElementById('loginError');
      if (errEl) {
        errEl.textContent = 'Ошибка соединения при входе. Попробуйте ещё раз.';
        errEl.classList.remove('hidden');
      }
    } finally {
      setLoginButtonLoading(false);
    }
  });

  await loadData();
  initApp();
}

startApp();