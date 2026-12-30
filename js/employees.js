function buildEmployeeDiff(before, after, photoChanged = false) {
  const changes = [];
  const pushDiff = (label, oldVal, newVal) => {
    const a = String(oldVal ?? '').trim();
    const b = String(newVal ?? '').trim();
    if (a !== b) changes.push(`${label}: ${a || '—'} → ${b || '—'}`);
  };

  pushDiff('ФИО', before.name, after.name);
  pushDiff('должность', before.position, after.position);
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

async function uploadIdPhoto(file) {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await db.storage.from('id-photos').upload(fileName, file);
  if (error) throw error;
  const { data } = db.storage.from('id-photos').getPublicUrl(fileName);
  return data.publicUrl;
}

function populateWagonFilters() {
  const topSel = document.getElementById('filterWagonTop');
  const botSel = document.getElementById('filterWagonBottom');
  if (!topSel || !botSel) return;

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
  if (!topSel || !botSel) return;
  if (source === 'top') botSel.value = topSel.value;
  else topSel.value = botSel.value;
  renderEmployees();
}

function resetFilters() {
  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val;
  };
  setVal('searchInput', '');
  setVal('filterDivision', 'ALL');
  setVal('filterGroup', 'ALL');
  setVal('filterWagonTop', 'ALL');
  setVal('filterWagonBottom', 'ALL');
  setVal('filterPpe', 'ALL');
  renderEmployees();
}

function getFilteredEmployees() {
  const q = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
  const div = document.getElementById('filterDivision')?.value || 'ALL';
  const grp = document.getElementById('filterGroup')?.value || 'ALL';
  const wagon = document.getElementById('filterWagonTop')?.value || 'ALL';
  const ppe = document.getElementById('filterPpe')?.value || 'ALL';

  return employees.filter(emp => {
    const matchSearch =
      !q ||
      (emp.name || '').toLowerCase().includes(q) ||
      (emp.phone || '').toLowerCase().includes(q) ||
      (emp.position || '').toLowerCase().includes(q) ||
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

function getDivisionBadgeClass(division) {
  if (division === 'SAMGA') return 'bg-sky-50 text-sky-800 border-sky-200';
  if (division === 'AZIMUT') return 'bg-indigo-50/80 text-indigo-800 border-indigo-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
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

  document.getElementById('emptyState')?.classList.toggle('hidden', list.length > 0);
  document.getElementById('tableContainer')?.classList.toggle('hidden', list.length === 0 || viewMode !== 'table');
  document.getElementById('cardsContainer')?.classList.toggle('hidden', list.length === 0 || viewMode !== 'cards');

  const tbody = document.getElementById('employeeTableBody');
  if (tbody) {
    tbody.innerHTML = list.map(emp => {
      const divClass = getDivisionBadgeClass(emp.division);
      const safeId = encodeURIComponent(String(emp.id));
      const wagonLabel = emp.wagonNumber
        ? `<span class="inline-flex px-2.5 py-0.5 rounded-md text-xs font-semibold bg-[#eef4fa] text-[#27425d] border border-[#c8d8e8]">Вагон ${escapeHtml(emp.wagonNumber)}</span>`
        : `<span class="text-xs text-[#8fa5bc]">Не указан</span>`;

      return `
        <tr onclick="openEmployeeDetailsModal(decodeURIComponent('${safeId}'))"
          class="hover:bg-sky-50/40 transition cursor-pointer">
          <td class="py-3 px-4">
            <div class="flex items-center gap-3">
              <img src="${escapeHtml(emp.photo || '')}" alt="ID" onclick="event.stopPropagation(); openPhotoModal(decodeURIComponent('${safeId}'))"
                class="w-14 h-9 rounded-lg object-cover border border-slate-200 cursor-pointer hover:opacity-80 shrink-0" title="Нажмите для увеличения" />
              <div class="font-semibold text-[#1e334a]">${escapeHtml(emp.name)}</div>
            </div>
          </td>
          <td class="py-3 px-4 text-[#4a6582] whitespace-nowrap">${escapeHtml(emp.phone || '—')}</td>
          <td class="py-3 px-4">
            <span class="inline-flex px-2 py-0.5 rounded-md text-xs font-bold border ${divClass}">${escapeHtml(emp.division)}</span>
            <div class="text-xs text-[#5b7694] mt-0.5">${escapeHtml(emp.group || '')}</div>
            ${emp.position ? `<div class="text-xs text-[#4a6582] mt-0.5">${escapeHtml(emp.position)}</div>` : ''}
          </td>
          <td class="py-3 px-4 whitespace-nowrap">${wagonLabel}</td>
          <td class="py-3 px-4 text-[#4a6582] whitespace-nowrap">${escapeHtml(emp.arrivalDate || '—')}</td>
          <td class="py-3 px-4">
            <div class="flex items-center gap-2">
              ${canEdit ? `<button onclick="event.stopPropagation(); changeDays(decodeURIComponent('${safeId}'), -1)" class="w-6 h-6 rounded bg-slate-200 hover:bg-slate-300 font-bold text-xs cursor-pointer">-</button>` : ''}
              <span class="font-bold text-[#1e334a] min-w-[2.2rem] text-center">${emp.daysWorked} дн.</span>
              ${canEdit ? `<button onclick="event.stopPropagation(); changeDays(decodeURIComponent('${safeId}'), 1)" class="w-6 h-6 rounded bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold text-xs cursor-pointer">+</button>` : ''}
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
            <button onclick="event.stopPropagation(); openEmployeeModal(decodeURIComponent('${safeId}'))" class="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#eef4fa] hover:bg-[#e1ecf7] text-[#27425d] mr-1 cursor-pointer">Изм.</button>
            <button onclick="event.stopPropagation(); deleteEmployee(decodeURIComponent('${safeId}'))" class="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer">Уд.</button>
          </td>` : ''}
        </tr>
      `;
    }).join('');
  }

  const cards = document.getElementById('cardsContainer');
  if (cards) {
    cards.innerHTML = list.map(emp => {
      const divClass = getDivisionBadgeClass(emp.division);
      const safeId = encodeURIComponent(String(emp.id));
      return `
        <div onclick="openEmployeeDetailsModal(decodeURIComponent('${safeId}'))"
          class="bg-white rounded-2xl border border-[#d8e3ef] p-4 shadow-sm flex flex-col gap-3 cursor-pointer transition hover:shadow-md hover:border-[#9eb9d6]">
          <div class="flex items-start gap-3">
            <img src="${escapeHtml(emp.photo || '')}" alt="ID" onclick="event.stopPropagation(); openPhotoModal(decodeURIComponent('${safeId}'))"
              class="w-20 h-14 rounded-xl object-cover border border-slate-200 cursor-pointer shrink-0" />
            <div class="min-w-0">
              <h4 class="font-bold text-[#1e334a] text-sm truncate">${escapeHtml(emp.name)}</h4>
              <p class="text-xs text-[#5b7694]">${escapeHtml(emp.phone || '—')}</p>
              <span class="inline-flex mt-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${divClass}">${escapeHtml(emp.division)}</span>
            </div>
          </div>
          <div class="text-xs text-[#4a6582] space-y-1 bg-[#f4f8fc] rounded-xl p-3">
            <div><span class="font-semibold">Группа:</span> ${escapeHtml(emp.group || '')}</div>
            ${emp.position ? `<div><span class="font-semibold">Должность:</span> ${escapeHtml(emp.position)}</div>` : ''}
            <div><span class="font-semibold">Вагон:</span> ${emp.wagonNumber ? `Вагон ${escapeHtml(emp.wagonNumber)}` : 'Не указан'}</div>
            <div><span class="font-semibold">Прибытие:</span> ${escapeHtml(emp.arrivalDate || '—')}</div>
            <div class="flex items-center justify-between pt-1">
              <span class="font-semibold">Отработано в месяце:</span>
              <div class="flex items-center gap-1.5">
                ${canEdit ? `<button onclick="event.stopPropagation(); changeDays(decodeURIComponent('${safeId}'), -1)" class="w-6 h-6 rounded bg-slate-200 font-bold cursor-pointer">-</button>` : ''}
                <span class="font-bold text-[#1e334a]">${emp.daysWorked} дн.</span>
                ${canEdit ? `<button onclick="event.stopPropagation(); changeDays(decodeURIComponent('${safeId}'), 1)" class="w-6 h-6 rounded bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold text-xs cursor-pointer">+</button>` : ''}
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
            <button onclick="event.stopPropagation(); openEmployeeModal(decodeURIComponent('${safeId}'))" class="flex-1 py-1.5 rounded-lg text-xs font-semibold bg-[#eef4fa] hover:bg-[#e1ecf7] text-[#27425d] cursor-pointer">Редактировать</button>
            <button onclick="event.stopPropagation(); deleteEmployee(decodeURIComponent('${safeId}'))" class="py-1.5 px-3 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer">Удалить</button>
          </div>` : ''}
        </div>
      `;
    }).join('');
  }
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

function togglePpeSizeField(type, keepValue = false) {
  const isUniform = type === 'uniform';
  const checkbox = document.getElementById(isUniform ? 'empUniform' : 'empBoots');
  const wrap = document.getElementById(isUniform ? 'empUniformSizeWrap' : 'empBootsSizeWrap');
  const input = document.getElementById(isUniform ? 'empUniformSize' : 'empBootsSize');
  if (!checkbox || !wrap || !input) return;

  const checked = checkbox.checked;
  wrap.classList.toggle('hidden', !checked);
  input.required = checked;
  if (!checked && !keepValue) input.value = '';
}

function openEmployeeModal(id = null) {
  if (!canEditData()) return;
  const isEdit = id !== null && id !== '';
  selectedPhotoFile = null;

  const titleEl = document.getElementById('employeeModalTitle');
  if (titleEl) {
    titleEl.textContent = isEdit ? 'Редактировать сотрудника' : 'Добавить сотрудника';
  }
  const photoFileEl = document.getElementById('empPhotoFile');
  if (photoFileEl) photoFileEl.value = '';

  if (isEdit) {
    const emp = employees.find(e => String(e.id) === String(id));
    if (!emp) return;
    document.getElementById('empId').value = emp.id;
    document.getElementById('empName').value = emp.name || '';
    document.getElementById('empPosition').value = emp.position || '';
    document.getElementById('empPhone').value = emp.phone || '';
    document.getElementById('empArrival').value = emp.arrivalDate || '';
    document.getElementById('empDivision').value = emp.division || '';
    document.getElementById('empGroup').value = emp.group || '';
    document.getElementById('empWagon').value = emp.wagonNumber || '';
    document.getElementById('empDaysWorked').value = emp.daysWorked ?? 0;
    document.getElementById('empUniform').checked = Boolean(emp.uniform);
    document.getElementById('empUniformSize').value = emp.uniformSize || '';
    document.getElementById('empBoots').checked = Boolean(emp.boots);
    document.getElementById('empBootsSize').value = emp.bootsSize || '';
    document.getElementById('empHat').checked = Boolean(emp.hat);
    document.getElementById('empPhotoData').value = emp.photo || '';
    const previewImg = document.getElementById('photoPreview');
    if (previewImg) previewImg.src = emp.photo || '';
    document.getElementById('photoPreviewWrap')?.classList.remove('hidden');
  } else {
    document.getElementById('employeeForm')?.reset();
    document.getElementById('empId').value = '';
    document.getElementById('empPosition').value = '';
    document.getElementById('empGroup').value = '';
    document.getElementById('empWagon').value = '';
    document.getElementById('empUniformSize').value = '';
    document.getElementById('empBootsSize').value = '';
    document.getElementById('empPhotoData').value = '';
    document.getElementById('photoPreviewWrap')?.classList.add('hidden');
  }

  togglePpeSizeField('uniform', isEdit);
  togglePpeSizeField('boots', isEdit);
  const phoneInput = document.getElementById('empPhone');
  if (phoneInput) phoneInput.required = !canManageUsers();

  const modal = document.getElementById('employeeModal');
  if (!modal) return;

  modal.classList.remove('hidden');
  resetModalScroll('employeeModal');

  requestAnimationFrame(() => {
    resetModalScroll('employeeModal');
    document.getElementById('empName')?.focus({ preventScroll: true });
  });
}

function closeEmployeeModal() {
  document.getElementById('employeeModal')?.classList.add('hidden');
}

function openEmployeeDetailsModal(empId) {
  const emp = employees.find(e => String(e.id) === String(empId));
  const modal = document.getElementById('employeeDetailModal');
  if (!emp || !modal) return;

  const posEl = document.getElementById('detailEmpPosition');
  if (posEl) {
    posEl.textContent = emp.position && emp.position.trim() ? emp.position.trim() : '—';
  }

  document.getElementById('empDetailTitle').textContent = emp.name || 'Без имени';
  document.getElementById('empDetailPhone').textContent = emp.phone || '—';
  document.getElementById('empDetailWagon').textContent = emp.wagonNumber ? `Вагон ${emp.wagonNumber}` : 'Не указан';
  document.getElementById('empDetailArrival').textContent = emp.arrivalDate || '—';
  document.getElementById('empDetailDays').textContent = `${emp.daysWorked ?? 0} дн.`;
  document.getElementById('empDetailGroup').textContent = emp.group || '';
  document.getElementById('empDetailSubline').textContent = `ID: ${emp.id}`;

  const divEl = document.getElementById('empDetailDivision');
  if (divEl) {
    divEl.className = `inline-flex px-2 py-0.5 rounded-md text-xs font-bold border ${getDivisionBadgeClass(emp.division)}`;
    divEl.textContent = emp.division || '—';
  }

  const photoEl = document.getElementById('empDetailPhoto');
  if (photoEl) {
    photoEl.src = emp.photo || '';
    photoEl.onclick = (e) => {
      e.stopPropagation();
      openPhotoModal(emp.id);
    };
  }

  const ppeEl = document.getElementById('empDetailPpe');
  if (ppeEl) {
    ppeEl.innerHTML = [
      ppeBadge('Одежда', emp.uniform, emp.uniformSize),
      ppeBadge('Обувь', emp.boots, emp.bootsSize),
      ppeBadge('Шапка', emp.hat)
    ].join('');
  }

  const adminActions = document.getElementById('empDetailAdminActions');
  const canEdit = typeof canEditData === 'function' ? canEditData() : false;
  adminActions?.classList.toggle('hidden', !canEdit);

  if (canEdit) {
    const editBtn = document.getElementById('empDetailEditBtn');
    const delBtn = document.getElementById('empDetailDeleteBtn');
    if (editBtn) {
      editBtn.onclick = () => {
        closeEmployeeDetailModal();
        openEmployeeModal(emp.id);
      };
    }
    if (delBtn) {
      delBtn.onclick = () => {
        closeEmployeeDetailModal();
        deleteEmployee(emp.id);
      };
    }
  }

  modal.classList.remove('hidden');
  resetModalScroll('employeeDetailModal');

  requestAnimationFrame(() => {
    resetModalScroll('employeeDetailModal');
  });
}

function closeEmployeeDetailModal() {
  const modal = document.getElementById('employeeDetailModal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function handlePhotoUpload(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  selectedPhotoFile = file;
  const reader = new FileReader();
  reader.onload = function (ev) {
    const preview = document.getElementById('photoPreview');
    if (preview) preview.src = ev.target.result;
    document.getElementById('photoPreviewWrap')?.classList.remove('hidden');
  };
  reader.readAsDataURL(file);
}

function openPhotoModal(id) {
  const emp = employees.find(e => String(e.id) === String(id));
  if (!emp) return;
  document.getElementById('photoModalTitle').textContent = `${emp.name} — Удостоверение`;
  document.getElementById('photoModalImg').src = emp.photo || '';
  document.getElementById('photoModal')?.classList.remove('hidden');
}

function closePhotoModal() {
  document.getElementById('photoModal')?.classList.add('hidden');
}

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
  if (error) {
    employees = prevEmployees;
    renderStats();
    populateWagonFilters();
    renderEmployees();
    alert('Ошибка удаления: ' + error.message);
    return;
  }

  await writeAuditLog(`Удалил сотрудника «${emp.name}»`, 'employee', emp.id);
}

function bindEmployeeEvents() {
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

  document.getElementById('employeeForm')?.addEventListener('submit', async function (e) {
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
      position: document.getElementById('empPosition').value.trim(),
      phone,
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

    const prevEmp = idVal ? employees.find(emp => String(emp.id) === String(idVal)) : null;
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
      await writeAuditLog(`Изменил сотрудника «${name}» (${division})${details}`, 'employee', idVal);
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
}

function resetModalScroll(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;

  modal.scrollTop = 0;
  modal
    .querySelectorAll('.modal-box, [data-modal-scroll], .overflow-y-auto, form')
    .forEach(el => {
      el.scrollTop = 0;
    });
}