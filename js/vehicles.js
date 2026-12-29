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

  const encodedPath = path.split('/').map(part => encodeURIComponent(part)).join('/');
  const link = document.createElement('a');
  link.href = encodedPath;
  link.download = path.split('/').pop();
  document.body.appendChild(link);
  link.click();
  link.remove();
}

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

function setCopyTargetValue(targetId, value) {
  const btn = document.querySelector(`[data-copy-target="${targetId}"]`);
  if (!btn) return;
  const clean = value == null ? '' : String(value).trim();
  if (clean) {
    btn.dataset.copyValue = clean;
    btn.classList.remove('opacity-40', 'pointer-events-none');
  } else {
    delete btn.dataset.copyValue;
    btn.classList.add('opacity-40', 'pointer-events-none');
  }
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

  setCopyTargetValue('vehDetailPlate', v.plateNumber);
  setCopyTargetValue('vehDetailFuel', v.fuelType);
  setCopyTargetValue('vehDetailVin', v.vin);
  setCopyTargetValue('vehDetailCard', v.fuelCard);
  setCopyTargetValue('vehDetailYear', v.year);
  setCopyTargetValue('vehDetailTanks', v.tanksCount);

  const installBtn = document.getElementById('vehDownloadInstallActBtn');
  if (installBtn) {
    installBtn.disabled = !getVehicleActPath(v.plateNumber, 'install');
    installBtn.onclick = () => downloadVehicleActFile(v, 'install');
  }

  const defectBtn = document.getElementById('vehDownloadDefectActBtn');
  if (defectBtn) {
    defectBtn.disabled = !getVehicleActPath(v.plateNumber, 'defect');
    defectBtn.onclick = () => downloadVehicleActFile(v, 'defect');
  }

  const canEdit = canEditData();
  document.getElementById('vehDetailAdminActions').classList.toggle('hidden', !canEdit);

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

function bindVehicleEvents() {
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

  document.getElementById('vehicleForm')?.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (!canEditData()) return;

    const fuelCardFormatted = formatFuelCard(document.getElementById('vehFuelCard').value);
    if (fuelCardFormatted.replace(/\D/g, '').length !== 16) {
      return alert('Номер топливной карты должен содержать ровно 16 цифр.');
    }

    const idVal = document.getElementById('vehId').value;
    const prevVeh = idVal ? vehicles.find(v => String(v.id) === String(idVal)) : null;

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
      await writeAuditLog(`Изменил автомобиль «${payload.model}» (${payload.plate_number})${details}`, 'vehicle', idVal);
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
}
