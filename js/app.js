async function loadPartials() {
  const main = document.getElementById('appMain');
  const modalsRoot = document.getElementById('modalsRoot');
  const sections = ['employees', 'vehicles', 'users', 'logs'];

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

function switchTab(tab) {
  if ((tab === 'users' || tab === 'logs') && !canManageUsers()) tab = 'monitoring';
  if (tab === 'vehicles' && !canViewVehicles()) tab = 'monitoring';
  activeTab = tab;

  document.getElementById('monitoringSection').classList.toggle('hidden', tab !== 'monitoring');
  document.getElementById('vehiclesSection').classList.toggle('hidden', tab !== 'vehicles');
  document.getElementById('usersSection').classList.toggle('hidden', tab !== 'users');
  document.getElementById('logsSection').classList.toggle('hidden', tab !== 'logs');

  document.getElementById('tabMonitoring').classList.toggle('active', tab === 'monitoring');
  document.getElementById('tabVehicles').classList.toggle('active', tab === 'vehicles');
  document.getElementById('tabUsers').classList.toggle('active', tab === 'users');
  document.getElementById('tabLogs').classList.toggle('active', tab === 'logs');

  if (tab === 'logs') refreshLogs();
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

async function startApp() {
  await loadPartials();
  bindEmployeeEvents();
  bindVehicleEvents();
  bindUserEvents();
  document.getElementById('loginForm')?.addEventListener('submit', function (e) {
    e.preventDefault();
    attemptLogin(
      document.getElementById('loginId').value.trim(),
      document.getElementById('loginPassword').value.trim()
    );
  });
  await loadData();
  initApp();
}

startApp();
