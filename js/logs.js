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
