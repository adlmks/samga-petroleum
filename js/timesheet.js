let tsDivision = 'SAMGA';
const TS_CYCLE = ['', 'Р', 'К', 'О', 'УВ'];

// Локальный кэш табеля (ключ: `${division}_${year}_${month}`, где month = 1..12)
const tsStore = JSON.parse(localStorage.getItem('samga_timesheet_v1') || '{}');

const TS_GROUP_ORDER = [
  'Административный персонал',
  'Персонал лагеря',
  'Водители',
  'Техники/рабочие',
  'Топографы'
];

let tsRenderSeq = 0;

function normalizeTsGroupName(group) {
  const raw = String(group || '').trim();
  if (!raw) return 'Без группы';

  const compact = raw.replace(/\\+/g, '/').replace(/\s+/g, ' ').toLowerCase();
  if (compact === 'техники/рабочие' || compact === 'техники / рабочие') {
    return 'Техники/рабочие';
  }

  const matched = TS_GROUP_ORDER.find(g => g.toLowerCase() === compact);
  return matched || raw;
}

function getTsPeriod() {
  const monthIdx = Number(document.getElementById('tsMonthSelect')?.value ?? 11);
  const year = Number(document.getElementById('tsYearInput')?.value ?? 2026);
  const month = monthIdx + 1;
  const division = tsDivision;
  const key = `${division}_${year}_${month}`;
  return { monthIdx, year, month, division, key };
}

function getTsKey() {
  return getTsPeriod().key;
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
  saveTimesheetStore();
}

async function saveTimesheetRowToDb(division, year, month, employeeId) {
  if (typeof db === 'undefined' || !db) return;

  const id = String(employeeId);
  const periodKey = `${division}_${year}_${month}`;
  const entry = tsStore[periodKey]?.[id] || { marks: {}, note: '' };

  const { error } = await db
    .from('timesheet_entries')
    .upsert(
      {
        division,
        year,
        month,
        employee_id: id,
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

async function toggleTsCell(empId, day) {
  if (!canEditData()) return;
  const { division, year, month, key } = getTsPeriod();
  const id = String(empId);

  if (!tsStore[key]) tsStore[key] = {};
  if (!tsStore[key][id]) tsStore[key][id] = { marks: {}, note: '' };

  const current = tsStore[key][id].marks[day] || '';
  const next = TS_CYCLE[(TS_CYCLE.indexOf(current) + 1) % TS_CYCLE.length];
  if (next) tsStore[key][id].marks[day] = next;
  else delete tsStore[key][id].marks[day];

  saveTimesheetStore();
  renderTimesheet({ skipRemoteFetch: true });
  await saveTimesheetRowToDb(division, year, month, id);
}

async function updateTsNote(empId, value) {
  if (!canEditData()) return;
  const { division, year, month, key } = getTsPeriod();
  const id = String(empId);

  if (!tsStore[key]) tsStore[key] = {};
  if (!tsStore[key][id]) tsStore[key][id] = { marks: {}, note: '' };
  tsStore[key][id].note = value;

  saveTimesheetStore();
  await saveTimesheetRowToDb(division, year, month, id);
}

function saveTimesheetStore() {
  localStorage.setItem('samga_timesheet_v1', JSON.stringify(tsStore));
}

function renderTimesheetBody(tbody, monthIdx, year, daysCount, q, canEdit, monthData) {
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
      const empId = String(emp.id);
      const empRec = monthData[empId] || { marks: {}, note: '' };
      let workDays = 0;

      const dayCells = Array.from({ length: daysCount }, (_, i) => {
        const d = i + 1;
        const val = empRec.marks[d] || '';
        if (val === 'Р' || val === 'К') workDays++;
        return `
          <td onclick="toggleTsCell('${escapeHtml(empId)}', ${d})"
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
              ? `<input type="text" data-ts-note-id="${escapeHtml(empId)}" value="${escapeHtml(empRec.note || '')}"
                   onchange="updateTsNote('${escapeHtml(empId)}', this.value)"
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

async function renderTimesheet(options = {}) {
  const { skipRemoteFetch = false } = options;
  const thead = document.getElementById('tsTableHead');
  const tbody = document.getElementById('tsTableBody');
  if (!thead || !tbody) return;

  const { monthIdx, year, month, division, key } = getTsPeriod();
  const seq = ++tsRenderSeq;

  const monthNames = [
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
  ];
  const daysCount = getDaysInMonth(year, monthIdx);
  const { weekends } = getMonthCalendarDays(year, monthIdx);
  const q = (document.getElementById('tsSearchInput')?.value || '').trim().toLowerCase();
  const canEdit = canEditData();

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
      ${Array.from({ length: daysCount }, (_, i) => {
        const day = i + 1;
        const toneClass = weekends.has(day)
          ? 'bg-[#eef4fa] text-[#27425d]'
          : 'text-[#5b7694]';
        return `
          <th class="border-b border-r border-[#dce6f2] w-8 min-w-[2rem] py-1 text-center font-semibold ${toneClass}">${day}</th>
        `;
      }).join('')}
    </tr>
  `;

  const activeNoteId = document.activeElement?.getAttribute?.('data-ts-note-id') || null;
  renderTimesheetBody(tbody, monthIdx, year, daysCount, q, canEdit, tsStore[key] || {});

  if (!skipRemoteFetch && navigator.onLine) {
    await loadTimesheetFromDb(division, year, month);
    if (seq !== tsRenderSeq || getTsKey() !== key) return;

    const currentFocusedId = document.activeElement?.getAttribute?.('data-ts-note-id') || null;
    if (!currentFocusedId) {
      renderTimesheetBody(tbody, monthIdx, year, daysCount, q, canEdit, tsStore[key] || {});
    } else if (activeNoteId) {
      const noteInput = tbody.querySelector(`[data-ts-note-id="${CSS.escape(currentFocusedId)}"]`);
      const rec = tsStore[key]?.[currentFocusedId];
      if (noteInput && rec && document.activeElement !== noteInput) {
        noteInput.value = rec.note || '';
      }
    }
  }
}

function escapeCsvCell(val) {
  return `"${String(val ?? '').replace(/"/g, '""')}"`;
}

function exportTimesheetCsv() {
  const { monthIdx, year, key } = getTsPeriod();
  const daysCount = getDaysInMonth(year, monthIdx);
  const monthData = tsStore[key] || {};

  const headers = [
    '№', 'Ф.И.О.', 'Должность', 'Примечание',
    ...Array.from({ length: daysCount }, (_, i) => i + 1),
    'кол-во раб. дн.', 'Дата прибытия'
  ];
  const lines = [headers.join(';')];

  employees.filter(e => e.division === tsDivision).forEach((emp, i) => {
    const rec = monthData[String(emp.id)] || { marks: {}, note: '' };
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

function getExcelColLetter(colNum) {
  let s = '';
  let n = colNum;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function buildTimesheetSheet(wb, sheetName, division, monthIdx, year, subtitleText = '') {
  const { daysCount, weekends: greenDays, holidays: redDays } = getMonthCalendarDays(year, monthIdx);
  const monthNames = [
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
  ];

  const ws = wb.addWorksheet(sheetName);
  const startDayCol = 5; // E
  const endDayCol = startDayCol + daysCount - 1; // AI для 31 дня
  const workDaysCol = endDayCol + 1; // AJ
  const arrivalCol = endDayCol + 2; // AK

  // Строки 1–2: шапка документа
  ws.getCell('B1').value = 'Табель СП Малдыбай 3D-2D';
  ws.getCell('B1').font = { name: 'Aptos Narrow', size: 11 };
  if (subtitleText) {
    ws.getCell('C1').value = subtitleText;
    ws.getCell('C1').font = { name: 'Aptos Narrow', size: 11 };
  }
  ws.getCell('B2').value = monthNames[monthIdx];
  ws.getCell('C2').value = `${year}г.`;
  ws.getCell('B2').font = { name: 'Aptos Narrow', size: 11 };
  ws.getCell('C2').font = { name: 'Aptos Narrow', size: 11 };
  ws.getRow(2).height = 16;

  // Строки 3–4: объединённая шапка таблицы
  ws.mergeCells(3, 1, 4, 1);
  ws.mergeCells(3, 2, 4, 2);
  ws.mergeCells(3, 3, 4, 3);
  ws.mergeCells(3, 4, 4, 4);
  ws.mergeCells(3, startDayCol, 3, endDayCol);
  ws.mergeCells(3, arrivalCol, 4, arrivalCol);

  ws.getCell(3, 1).value = '№ п/п';
  ws.getCell(3, 2).value = 'Ф.И.О.';
  ws.getCell(3, 3).value = 'Должность';
  ws.getCell(3, 4).value = 'Примечание / комментарий';
  ws.getCell(3, startDayCol).value = monthNames[monthIdx];
  ws.getCell(3, workDaysCol).value = 'кол-во';
  ws.getCell(4, workDaysCol).value = 'раб. дн.';
  ws.getCell(arrivalCol, arrivalCol);
  ws.getCell(3, arrivalCol).value = 'Дата прибытия';

  ws.getRow(3).height = 30;
  ws.getRow(4).height = 16;


  for (let d = 1; d <= daysCount; d++) {
    const col = startDayCol + d - 1;
    const cell = ws.getCell(4, col);
    cell.value = d;
    if (division === 'SAMGA') {
      if (redDays.has(d)) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFF0000' } };
      } else if (greenDays.has(d)) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF92D050' } };
      }
    }
  }

  const thinBorder = { style: 'thin', color: { argb: 'FF000000' } };
  const medBorder = { style: 'medium', color: { argb: 'FF000000' } };

  for (let r = 3; r <= 4; r++) {
    for (let c = 1; c <= arrivalCol; c++) {
      const cell = ws.getCell(r, c);
      cell.font = { name: 'Aptos Narrow', size: 11, bold: true };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = {
        top: medBorder,
        bottom: medBorder,
        left: c === 1 ? medBorder : thinBorder,
        right: c === arrivalCol ? medBorder : thinBorder
      };
    }
  }

  // Данные за период (единый ключ `${division}_${year}_${month}`)
  const periodKey = `${division}_${year}_${monthIdx + 1}`;
  const monthData = tsStore[periodKey] || {};
  const list = employees.filter(e => e.division === division);

  const grouped = new Map();
  TS_GROUP_ORDER.forEach(g => grouped.set(g, []));
  list.forEach(emp => {
    const g = normalizeTsGroupName(emp.group);
    if (!grouped.has(g)) grouped.set(g, []);
    grouped.get(g).push(emp);
  });
  grouped.forEach(arr =>
    arr.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'ru', { sensitivity: 'base' }))
  );

  let rowIdx = 5;
  let seqNum = 1;

  for (const [groupName, groupEmps] of grouped.entries()) {
    if (!groupEmps.length) continue;

    ws.getRow(rowIdx).height = 15;
    const grpCell = ws.getCell(rowIdx, 2);
    grpCell.value = groupName;
    grpCell.font = { name: 'Aptos Narrow', size: 11, bold: true };
    rowIdx++;

    for (const emp of groupEmps) {
      const rec = monthData[String(emp.id)] || { marks: {}, note: '' };
      const startColLetter = getExcelColLetter(startDayCol);
      const endColLetter = getExcelColLetter(endDayCol);

      ws.getCell(rowIdx, 1).value = seqNum++;
      ws.getCell(rowIdx, 2).value = emp.name || '';
      ws.getCell(rowIdx, 3).value = emp.position || '';
      ws.getCell(rowIdx, 4).value = rec.note || '';

      for (let d = 1; d <= daysCount; d++) {
        const val = rec.marks?.[d] || '';
        const cell = ws.getCell(rowIdx, startDayCol + d - 1);
        cell.value = val || null;
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      }

      ws.getCell(rowIdx, workDaysCol).value = {
        formula: `COUNTIF(${startColLetter}${rowIdx}:${endColLetter}${rowIdx},"Р")+COUNTIF(${startColLetter}${rowIdx}:${endColLetter}${rowIdx},"К")`
      };
      ws.getCell(rowIdx, arrivalCol).value = emp.arrivalDate || '';

      for (let c = 1; c <= arrivalCol; c++) {
        const cell = ws.getCell(rowIdx, c);
        cell.font = { name: 'Aptos Narrow', size: 11 };
        cell.border = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };
        if (c === 1 || c >= startDayCol) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        }
      }
      rowIdx++;
    }
  }

  // Ширины колонок как в эталоне
  ws.getColumn(1).width = 6;
  ws.getColumn(2).width = 36.5;
  ws.getColumn(3).width = 26;
  ws.getColumn(4).width = 23;
  for (let d = 1; d <= daysCount; d++) {
    ws.getColumn(startDayCol + d - 1).width = daysCount === 31 && d === daysCount ? 4.5 : 4.2;
  }
  ws.getColumn(workDaysCol).width = 16;
  ws.getColumn(arrivalCol).width = 16.5;
}

// Фиксированные праздники РК (формат "М-Д"). При необходимости можно дополнять под конкретный год.
const KZ_HOLIDAYS = new Set([
  '1-1', '1-2',   // Новый год
  '3-8',          // 8 Марта
  '5-1',          // Праздник единства народа Казахстана
  '5-7',          // День защитника Отечества
  '5-9',          // День Победы
  '7-6',          // День Столицы
  '8-30',         // День Конституции
  '10-25',        // День Республики
  '12-16'         // День Независимости
]);

function getMonthCalendarDays(year, monthIdx) {
  const daysCount = getDaysInMonth(year, monthIdx);
  const weekends = new Set();
  const holidays = new Set();

  for (let d = 1; d <= daysCount; d++) {
    const dow = new Date(year, monthIdx, d).getDay(); // 0 = вс, 6 = сб
    if (dow === 0 || dow === 6) {
      weekends.add(d);
    }
    if (KZ_HOLIDAYS.has(`${monthIdx + 1}-${d}`)) {
      holidays.add(d);
    }
  }

  return { daysCount, weekends, holidays };
}

async function exportTimesheetXlsx() {
  if (typeof ExcelJS === 'undefined') {
    alert('Библиотека ExcelJS не загружена');
    return;
  }

  const { monthIdx, year } = getTsPeriod();
  const wb = new ExcelJS.Workbook();

  buildTimesheetSheet(wb, 'SAMGA', 'SAMGA', monthIdx, year);
  buildTimesheetSheet(wb, 'AZIMUT (ШФ)', 'AZIMUT', monthIdx, year, 'Шымкентский филиал');

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Табель_${year}-${String(monthIdx + 1).padStart(2, '0')}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}