let tsDivision = 'SAMGA';
const TS_CYCLE = ['', 'Р', 'К', 'О', 'УВ'];

// Временное локальное хранилище (ключ: `${division}_${year}_${month}`)
// Позже можно легко заменить на Supabase таблицу `timesheet_marks`
const tsStore = JSON.parse(localStorage.getItem('samga_timesheet_v1') || '{}');

const TS_GROUP_ORDER = [
  'Административный персонал',
  'Персонал лагеря',
  'Водители',
  'Техники/рабочие',
  'Топографы'
];

function normalizeTsGroupName(group) {
  const raw = String(group || '').trim();
  if (!raw) return 'Без группы';

  const compact = raw.replace(/\\/g, '/').replace(/\s+/g, ' ').toLowerCase();
  if (compact === 'техники/рабочие' || compact === 'техники / рабочие') {
    return 'Техники/рабочие';
  }

  const matched = TS_GROUP_ORDER.find(g => g.toLowerCase() === compact);
  return matched || raw;
}

function getTsKey() {
  const m = Number(document.getElementById('tsMonthSelect')?.value ?? 11);
  const y = Number(document.getElementById('tsYearInput')?.value ?? 2026);
  return `${tsDivision}_${y}_${m}`;
}

function getDaysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function setTimesheetDivision(div) {
  tsDivision = div;
  const samgaBtn = document.getElementById('tsTabSamga');
  const azimutBtn = document.getElementById('tsTabAzimut');

  if (samgaBtn && azimutBtn) {
    const isSamga = div === 'SAMGA';
    samgaBtn.className = `px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
      isSamga ? 'bg-white text-[#1e334a] shadow-sm' : 'text-[#5b7694] hover:text-[#1e334a]'
    }`;
    azimutBtn.className = `px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
      !isSamga ? 'bg-white text-[#1e334a] shadow-sm' : 'text-[#5b7694] hover:text-[#1e334a]'
    }`;
  }
  renderTimesheet();
}

async function loadTimesheetFromDb(division, year, month) {
  const periodKey = `${division}_${year}_${month}`;
  if (typeof db === 'undefined' || !db) return;

  const { data, error } = await db
    .from('timesheet_entries')
    .select('employee_id, marks, note')
    .eq('division', division)
    .eq('year', year)
    .eq('month', month);

  if (error) {
    console.error('Ошибка загрузки табеля из Supabase:', error);
    return;
  }

  const bucket = {};
  for (const row of data || []) {
    bucket[String(row.employee_id)] = {
      marks: row.marks && typeof row.marks === 'object' ? row.marks : {},
      note: row.note || ''
    };
  }

  tsStore[periodKey] = bucket;
  saveTimesheetStore(); // синхронизируем локальный кэш
}

async function saveTimesheetRowToDb(division, year, month, employeeId) {
  if (typeof db === 'undefined' || !db) return;

  const periodKey = `${division}_${year}_${month}`;
  const entry = tsStore[periodKey]?.[String(employeeId)] || { marks: {}, note: '' };

  const { error } = await db
    .from('timesheet_entries')
    .upsert(
      {
        division,
        year,
        month,
        employee_id: String(employeeId),
        marks: entry.marks || {},
        note: entry.note || '',
        updated_by: currentUser?.id || currentUser?.name || null,
        updated_at: new Date().toISOString()
      },
      { onConflict: 'division,year,month,employee_id' }
    );

  if (error) {
    console.error('Ошибка сохранения строки табеля в Supabase:', error);
  }
}

function getTsCellStyle(val) {
  if (val === 'Р') return 'bg-emerald-50 text-emerald-700 font-bold';
  if (val === 'К') return 'bg-sky-50 text-sky-700 font-bold';
  if (val === 'О') return 'bg-amber-50 text-amber-700 font-bold';
  if (val === 'УВ') return 'bg-rose-50 text-rose-700 font-bold';
  return 'bg-white text-[#8fa5bc]';
}

function toggleTsCell(empId, day) {
  if (!canEditData()) return;
  const key = getTsKey();
  if (!tsStore[key]) tsStore[key] = {};
  if (!tsStore[key][empId]) tsStore[key][empId] = { marks: {}, note: '' };

  const current = tsStore[key][empId].marks[day] || '';
  const next = TS_CYCLE[(TS_CYCLE.indexOf(current) + 1) % TS_CYCLE.length];
  if (next) tsStore[key][empId].marks[day] = next;
  else delete tsStore[key][empId].marks[day];

  saveTimesheetStore();
  renderTimesheet();
}

function updateTsNote(empId, value) {
  if (!canEditData()) return;
  const key = getTsKey();
  if (!tsStore[key]) tsStore[key] = {};
  if (!tsStore[key][empId]) tsStore[key][empId] = { marks: {}, note: '' };
  tsStore[key][empId].note = value;
  saveTimesheetStore();
}

function saveTimesheetStore() {
  localStorage.setItem('samga_timesheet_v1', JSON.stringify(tsStore));
}

async function renderTimesheet() {
  const thead = document.getElementById('tsTableHead');
  const tbody = document.getElementById('tsTableBody');
  if (!thead || !tbody) return;

  const monthIdx = Number(document.getElementById('tsMonthSelect')?.value ?? 11);
  const year = Number(document.getElementById('tsYearInput')?.value ?? 2026);
  const month = monthIdx + 1; // если в БД месяц хранится 1..12
  const division = tsDivision;
  const key = getTsKey();

  if (!tsStore[key] || navigator.onLine) {
    await loadTimesheetFromDb(division, year, month);
  }

  const monthNames = [
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
  ];
  const daysCount = getDaysInMonth(year, monthIdx);
  const q = (document.getElementById('tsSearchInput')?.value || '').trim().toLowerCase();
  const canEdit = canEditData();
  const monthData = tsStore[key] || {};

  thead.innerHTML = `
    <tr>
      <th rowspan="2" class="sticky left-0 z-30 bg-[#f4f8fc] border-b border-r border-[#dce6f2] px-2 py-2 w-10 text-center">№</th>
      <th rowspan="2" class="sticky left-10 z-30 bg-[#f4f8fc] border-b border-r border-[#dce6f2] px-3 py-2 min-w-[210px] text-left">Ф.И.О.</th>
      <th rowspan="2" class="border-b border-r border-[#dce6f2] px-3 py-2 min-w-[180px] text-left">Должность</th>
      <th rowspan="2" class="border-b border-r border-[#dce6f2] px-3 py-2 min-w-[150px] text-left">Примечание</th>
      <th colspan="${daysCount}" class="border-b border-r border-[#dce6f2] px-2 py-1.5 text-center font-bold text-[#27425d] bg-[#eef4fa]">
        ${monthNames[monthIdx]} ${year} г.
      </th>
      <th rowspan="2" class="border-b border-r border-[#dce6f2] px-2 py-2 min-w-[68px] text-center bg-[#eef4fa]">кол-во<br/>раб. дн.</th>
      <th rowspan="2" class="border-b border-[#dce6f2] px-2.5 py-2 min-w-[96px] text-center">Дата прибытия</th>
    </tr>
    <tr>
      ${Array.from({ length: daysCount }, (_, i) => `
        <th class="border-b border-r border-[#dce6f2] w-8 min-w-[2rem] py-1 text-center font-semibold text-[#5b7694]">${i + 1}</th>
      `).join('')}
    </tr>
  `;

  const list = employees.filter(emp => {
    const matchDiv = emp.division === tsDivision;
    const matchQ = !q ||
      (emp.name || '').toLowerCase().includes(q) ||
      (emp.position || '').toLowerCase().includes(q) ||
      (emp.group || '').toLowerCase().includes(q);
    return matchDiv && matchQ;
  });

  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="${daysCount + 6}" class="py-10 text-center text-[#5b7694]">Нет сотрудников для отображения</td></tr>`;
    return;
  }

  const grouped = new Map();
  TS_GROUP_ORDER.forEach(groupName => grouped.set(groupName, []));

  list.forEach(emp => {
    const groupName = normalizeTsGroupName(emp.group);
    if (!grouped.has(groupName)) grouped.set(groupName, []);
    grouped.get(groupName).push(emp);
  });

  grouped.forEach(groupEmps => {
    groupEmps.sort((a, b) =>
      String(a.name || '').localeCompare(String(b.name || ''), 'ru', { sensitivity: 'base' })
    );
  });

  let rowNum = 1;
  const rowsHtml = [];

  for (const [groupName, groupEmps] of grouped.entries()) {
    if (!groupEmps.length) continue;

    rowsHtml.push(`
      <tr class="bg-[#eef4fa]/80">
        <td colspan="${daysCount + 6}" class="sticky left-0 z-10 px-3 py-1.5 font-bold text-[#27425d] border-b border-[#dce6f2]">
          ${escapeHtml(groupName)}
        </td>
      </tr>
    `);

    groupEmps.forEach(emp => {
      const empRec = monthData[emp.id] || { marks: {}, note: '' };
      let workDays = 0;

      const dayCells = Array.from({ length: daysCount }, (_, i) => {
        const d = i + 1;
        const val = empRec.marks[d] || '';
        if (val === 'Р' || val === 'К') workDays++;
        return `
          <td onclick="toggleTsCell('${emp.id}', ${d})"
            class="border-r border-[#e8eff6] text-center align-middle select-none h-8 w-8 min-w-[2rem] ${getTsCellStyle(val)} ${canEdit ? 'cursor-pointer hover:brightness-95' : ''}">
            ${val}
          </td>
        `;
      }).join('');

      rowsHtml.push(`
        <tr class="hover:bg-sky-50/40 transition">
          <td class="sticky left-0 z-10 bg-white border-r border-[#dce6f2] px-2 text-center font-semibold text-[#5b7694]">${rowNum++}</td>
          <td class="sticky left-10 z-10 bg-white border-r border-[#dce6f2] px-3 font-semibold text-[#1e334a] whitespace-nowrap">${escapeHtml(emp.name)}</td>
          <td class="border-r border-[#e8eff6] px-3 text-[#4a6582] whitespace-nowrap">${escapeHtml(emp.position || '—')}</td>
          <td class="border-r border-[#e8eff6] px-1.5">
            ${canEdit
              ? `<input type="text" value="${escapeHtml(empRec.note || '')}" onchange="updateTsNote('${emp.id}', this.value)"
                   placeholder="—" class="w-full px-1.5 py-1 rounded bg-transparent hover:bg-[#f4f8fc] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#4f83b5] text-xs text-[#1e334a]" />`
              : `<span class="px-1.5 text-[#4a6582]">${escapeHtml(empRec.note || '')}</span>`
            }
          </td>
          ${dayCells}
          <td class="border-r border-[#dce6f2] text-center font-extrabold text-[#1e334a] bg-[#f9fcff]">${workDays}</td>
          <td class="px-2.5 text-center text-[#4a6582] whitespace-nowrap">${escapeHtml(emp.arrivalDate || '—')}</td>
        </tr>
      `);
    });
  }

  tbody.innerHTML = rowsHtml.join('');
}

function escapeCsvCell(val) {
  return `"${String(val ?? '').replace(/"/g, '""')}"`;
}

function exportTimesheetCsv() {
  const monthIdx = Number(document.getElementById('tsMonthSelect')?.value ?? 11);
  const year = Number(document.getElementById('tsYearInput')?.value ?? 2026);
  const daysCount = getDaysInMonth(year, monthIdx);
  const monthData = tsStore[getTsKey()] || {};

  const headers = [
    '№', 'Ф.И.О.', 'Должность', 'Примечание',
    ...Array.from({ length: daysCount }, (_, i) => i + 1),
    'кол-во раб. дн.', 'Дата прибытия'
  ];
  const lines = [headers.join(';')];

  employees.filter(e => e.division === tsDivision).forEach((emp, i) => {
    const rec = monthData[emp.id] || { marks: {}, note: '' };
    const marks = Array.from({ length: daysCount }, (_, d) => rec.marks[d + 1] || '');
    const workDays = marks.filter(v => v === 'Р' || v === 'К').length;
    lines.push([
      i + 1,
      escapeCsvCell(emp.name),
      escapeCsvCell(emp.position || ''),
      escapeCsvCell(rec.note || ''),
      ...marks,
      workDays,
      escapeCsvCell(emp.arrivalDate || '')
    ].join(';'));
  });

  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Табель_${tsDivision}_${year}-${String(monthIdx + 1).padStart(2, '0')}.csv`;
  a.click();
}