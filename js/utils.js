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

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatBoolPpe(enabled, size = '') {
  if (!enabled) return '✕';
  return size ? `✓ (${size})` : '✓';
}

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

function formatFuelCard(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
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

// ==================== PIN-МОДАЛКА И ПРЕДУПРЕЖДЕНИЯ ====================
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
    if (pinModalResolver) pinModalResolver(false);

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
      submitCode(inputs.map(el => el.value).join(''));
    }

    inputs.forEach((input, idx) => {
      input._pinInputHandler = () => {
        input.value = input.value.replace(/\D/g, '').slice(0, 1);
        setPinError(false);
        if (input.value && idx < inputs.length - 1) inputs[idx + 1].focus();
        const code = inputs.map(el => el.value).join('');
        if (code.length === inputs.length) submitCode(code);
      };

      input._pinKeyHandler = (e) => {
        if (e.key === 'Backspace' && !input.value && idx > 0) inputs[idx - 1].focus();
        else if (e.key === 'Escape') cleanup(false);
      };

      input._pinPasteHandler = (e) => {
        e.preventDefault();
        const digits = (e.clipboardData || window.clipboardData)
          ?.getData('text').replace(/\D/g, '').slice(0, inputs.length) || '';
        if (!digits) return;
        inputs.forEach((el, i) => { el.value = digits[i] || ''; });
        inputs[Math.min(digits.length, inputs.length - 1)]?.focus();
        if (digits.length === inputs.length) submitCode(digits);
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
  if (normalizeRole(currentUser?.role) === 'head_admin') {
    return confirm(`Удалить ${targetLabel}?`);
  }
  return requestPinModal(targetLabel, DELETE_PIN);
}

function resolvePinModal(value) {
  const resolver = pinModalResolver;
  if (resolver) {
    resolver(Boolean(value));
  } else {
    document.getElementById('pinModal')?.classList.add('hidden');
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

async function copyTextToClipboard(text) {
  const value = String(text ?? '').trim();
  if (!value || ['—', 'Не указан', 'Не указано', 'Не привязана'].includes(value)) {
    return false;
  }

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch (_) {
    // Fallback ниже
  }

  const textarea = document.createElement('textarea');
  textarea.value = value;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '0';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();

  let copied = false;
  try {
    copied = document.execCommand('copy');
  } finally {
    document.body.removeChild(textarea);
  }
  return copied;
}

function initCopyTargetButtons() {
  if (document._copyTargetBound) return;
  document._copyTargetBound = true;

  document.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-copy-target]');
    if (!btn) return;

    event.preventDefault();
    event.stopPropagation();

    const targetId = btn.getAttribute('data-copy-target');
    const targetEl = targetId ? document.getElementById(targetId) : null;
    const rawValue = (btn.dataset.copyValue ?? targetEl?.textContent ?? '').trim();

    const ok = await copyTextToClipboard(rawValue);
    if (!ok) {
      if (typeof showToast === 'function') showToast('Нет данных для копирования');
      return;
    }

    btn.classList.add('is-copied');
    clearTimeout(btn._copyTimer);
    btn._copyTimer = setTimeout(() => {
      btn.classList.remove('is-copied');
    }, 1100);

    if (typeof showToast === 'function') {
      showToast(`Скопировано: ${rawValue}`);
    }
  });
}

initCopyTargetButtons();
document.addEventListener('DOMContentLoaded', initCopyTargetButtons);
