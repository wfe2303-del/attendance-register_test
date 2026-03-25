async function api(url, options = {}) {
  const response = await fetch(url, options);
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : await response.text();

  if (!response.ok) {
    throw new Error(data.message || data || '요청 실패');
  }

  return data;
}

function $(selector) {
  return document.querySelector(selector);
}

function setMessage(selector, message, isError = false) {
  const element = $(selector);
  if (!element) return;
  element.textContent = message || '';
  element.classList.toggle('error', Boolean(isError));
}

async function loadSettings() {
  const settings = await api('/api/settings');
  const form = $('#settingsForm');
  form.targetBaseUrl.value = settings.targetBaseUrl || '';
  form.targetLoginId.value = settings.targetLoginId || '';
  form.targetLoginPassword.value = '';
  form.syncCron.value = settings.syncCron || '0 * * * *';
  form.headless.checked = settings.headless !== false;
}

async function loadScheduler() {
  const status = await api('/api/scheduler');
  $('#schedulerInfo').innerHTML = `
    <div><strong>Cron:</strong> ${status.cron}</div>
    <div><strong>스케줄러 실행:</strong> ${status.running ? '예' : '아니오'}</div>
    <div><strong>현재 동기화 중:</strong> ${status.isSyncing ? '예' : '아니오'}</div>
  `;
}

function renderPayments(items) {
  const tbody = $('#paymentsTbody');
  tbody.innerHTML = items.map((item) => `
    <tr>
      <td>${escapeHtml(item.buyerName || '')}</td>
      <td>${escapeHtml(item.phone || '')}</td>
      <td>${escapeHtml(item.lectureName || '')}</td>
      <td>${escapeHtml(String(item.paymentAmount || 0))}</td>
      <td>${escapeHtml(String(item.refundAmount || 0))}</td>
      <td>${escapeHtml(item.paymentDate || '')}</td>
      <td>${escapeHtml(item.refundDate || '')}</td>
      <td>${escapeHtml(item.status || '')}</td>
      <td>${escapeHtml(item.sourceType || '')}</td>
      <td>${escapeHtml(item.memo || '')}</td>
    </tr>
  `).join('');
}

function renderRuns(items) {
  const tbody = $('#runsTbody');
  tbody.innerHTML = items.map((item) => `
    <tr>
      <td>${escapeHtml(item.startedAt || '')}</td>
      <td>${escapeHtml(item.endedAt || '')}</td>
      <td>${escapeHtml(item.trigger || '')}</td>
      <td>${escapeHtml(item.status || '')}</td>
      <td>${escapeHtml(String(item.importedCount || 0))}</td>
      <td>${escapeHtml(String(item.updatedCount || 0))}</td>
      <td>${escapeHtml(item.downloadedFile || '')}</td>
      <td>${escapeHtml(item.errorMessage || '')}</td>
    </tr>
  `).join('');
}

async function loadPayments() {
  const q = $('#searchInput').value.trim();
  const sourceType = $('#sourceTypeFilter').value;
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (sourceType) params.set('sourceType', sourceType);
  const data = await api(`/api/payments?${params.toString()}`);
  renderPayments(data.items);
}

async function loadRuns() {
  const data = await api('/api/runs');
  renderRuns(data.items);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

$('#settingsForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  setMessage('#settingsMessage', '저장 중...');

  try {
    const form = event.currentTarget;
    const payload = {
      targetBaseUrl: form.targetBaseUrl.value.trim(),
      targetLoginId: form.targetLoginId.value.trim(),
      targetLoginPassword: form.targetLoginPassword.value.trim() || '__KEEP__',
      syncCron: form.syncCron.value.trim(),
      headless: form.headless.checked
    };

    await api('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    setMessage('#settingsMessage', '설정을 저장했습니다.');
    form.targetLoginPassword.value = '';
    await loadScheduler();
  } catch (error) {
    setMessage('#settingsMessage', error.message, true);
  }
});

$('#syncNowBtn').addEventListener('click', async () => {
  setMessage('#syncMessage', '동기화 실행 중...');
  try {
    const data = await api('/api/sync/now', { method: 'POST' });
    setMessage('#syncMessage', `완료: 신규 ${data.result.insertedCount}건 / 업데이트 ${data.result.updatedCount}건`);
    await Promise.all([loadPayments(), loadRuns(), loadScheduler()]);
  } catch (error) {
    setMessage('#syncMessage', error.message, true);
  }
});

$('#manualCashForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  setMessage('#manualCashMessage', '저장 중...');
  try {
    const form = event.currentTarget;
    const payload = Object.fromEntries(new FormData(form).entries());
    await api('/api/cash/manual', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    form.reset();
    setMessage('#manualCashMessage', '현금결제를 저장했습니다.');
    await loadPayments();
  } catch (error) {
    setMessage('#manualCashMessage', error.message, true);
  }
});

$('#cashCsvForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  setMessage('#cashCsvMessage', '업로드 중...');
  try {
    const formData = new FormData(event.currentTarget);
    await api('/api/cash/csv', {
      method: 'POST',
      body: formData
    });
    setMessage('#cashCsvMessage', '현금결제 CSV를 반영했습니다.');
    event.currentTarget.reset();
    await loadPayments();
  } catch (error) {
    setMessage('#cashCsvMessage', error.message, true);
  }
});

$('#refreshPaymentsBtn').addEventListener('click', loadPayments);
$('#searchInput').addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    loadPayments();
  }
});
$('#sourceTypeFilter').addEventListener('change', loadPayments);

$('#logoutBtn').addEventListener('click', async () => {
  await api('/auth/logout', { method: 'POST' });
  location.href = '/';
});

(async function bootstrap() {
  try {
    const me = await api('/auth/me');
    if (!me.authenticated) {
      location.href = '/';
      return;
    }

    await Promise.all([
      loadSettings(),
      loadScheduler(),
      loadPayments(),
      loadRuns()
    ]);
  } catch (error) {
    alert(error.message);
    location.href = '/';
  }
})();
