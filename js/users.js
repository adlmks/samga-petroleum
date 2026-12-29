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

function renderUsers() {
  if (!canManageUsers()) return;
  const sortedUsers = [...users].sort((a, b) => {
    const roleA = normalizeRole(a.role);
    const roleB = normalizeRole(b.role);
    const diff = (ROLE_PRIORITY[roleA] ?? 99) - (ROLE_PRIORITY[roleB] ?? 99);
    if (diff !== 0) return diff;
    if (a.id === currentUser?.id) return -1;
    if (b.id === currentUser?.id) return 1;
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
  document.getElementById('userIdInput').value = `SP-${Math.floor(100 + Math.random() * 900)}`;
}

function generateRandomPassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let pass = '';
  for (let i = 0; i < 8; i++) pass += chars[Math.floor(Math.random() * chars.length)];
  document.getElementById('userPassInput').value = pass;
}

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

function bindUserEvents() {
  document.getElementById('userForm')?.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (!canManageUsers()) return;

    const originalId = document.getElementById('editUserOriginalId').value;
    const prevUser = originalId ? users.find(u => u.id === originalId) : null;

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
}
