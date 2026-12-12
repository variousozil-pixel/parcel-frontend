// admin.js - running the business: dashboard, shipments, runs, users, prices, sessions, security log

let me = null;
const msg = (text, type = 'danger') => showAlert($('adminMsg'), text, type);

// Every price the admin can set, in a sensible order
const RULES = [
  ['zone_same_city', 'Same city'], ['zone_nearby', 'Same governorate, other city'], ['zone_far', 'Different governorate'],
  ['weight_0_2', 'Up to 2 kg'], ['weight_2_5', '2 to 5 kg'], ['weight_5_10', '5 to 10 kg'],
  ['weight_10_20', '10 to 20 kg'], ['express', 'Express delivery']
];

// ---------- Dashboard ----------
async function loadDashboard() {
  const d = await api('/admin/dashboard');
  const card = (title, value, extra = '') => `<div class="col-6 col-md-3"><div class="card card-body ${extra}">
    <div class="small text-muted">${esc(title)}</div><div class="stat">${esc(value)}</div></div></div>`;
  $('dashCards').innerHTML =
    card('Booked today', d.bookedToday) + card('Delivered', d.delivered) +
    card('Revenue (delivered)', money(d.revenue)) + card('Waiting for a driver', d.shipmentsByStatus.requested) +
    Object.entries(d.shipmentsByStatus).map(([status, n]) => `<div class="col-6 col-md-3"><div class="card card-body">
      <div>${statusBadge(status)}</div><div class="stat">${esc(n)}</div></div></div>`).join('');
}

// ---------- Shipments + delivery runs ----------
async function loadDrivers() {
  const { users } = await api('/admin/users?role=driver');
  const active = users.filter((u) => u.is_active);
  $('driverSelect').innerHTML = active.length === 0 ? '<option value="">No active drivers</option>'
    : active.map((u) => `<option value="${u.id}">${esc(u.name)}</option>`).join('');
}

async function loadShipments() {
  const status = $('statusFilter').value;
  const { shipments } = await api(`/admin/shipments${status ? `?status=${encodeURIComponent(status)}` : ''}`);
  $('shipList').innerHTML = shipments.length === 0 ? '<p class="text-muted small">No shipments.</p>'
    : `<table class="table table-sm"><thead><tr><th></th><th>Tracking</th><th>Status</th><th>Sender</th><th>To</th><th>Price</th><th></th></tr></thead>
      <tbody>${shipments.map((s) => `<tr>
        <td>${s.status === 'at_warehouse' ? `<input type="checkbox" class="form-check-input run-pick" value="${s.id}" aria-label="Add to run" />` : ''}</td>
        <td>${esc(s.tracking_number)}${s.is_express ? ' <span class="badge text-bg-warning">Express</span>' : ''}</td>
        <td>${statusBadge(s.status)}</td><td>${esc(s.sender_name)}</td>
        <td>${esc(`${s.recipient_city}, ${s.recipient_governorate}`)}</td><td>${esc(money(s.price))}</td>
        <td class="text-end">
          ${s.status === 'requested' ? `<button class="btn btn-sm btn-primary" data-assign="${s.id}" type="button">Assign driver</button>` : ''}
          <button class="btn btn-sm btn-outline-secondary" data-view="${s.id}" type="button">Timeline</button>
        </td></tr>`).join('')}</tbody></table>`;
}

$('statusFilter').addEventListener('change', () => loadShipments().catch((e) => msg(e.message)));

$('shipList').addEventListener('click', async (e) => {
  const d = e.target.dataset;
  try {
    if (d.assign) {
      const result = await api(`/admin/shipments/${d.assign}/assign-pickup`, { method: 'PATCH', body: { driverId: Number($('driverSelect').value) } });
      msg(result.message, 'success');
      loadShipments();
    }
    if (d.view) {
      const { shipment: s, history } = await api(`/admin/shipments/${d.view}`);
      $('shipDetails').innerHTML = `<div class="card card-body bg-light mt-2 fade-in">
        <h2 class="h6">${esc(s.tracking_number)} ${statusBadge(s.status)}</h2>
        <p class="small mb-2">Seal: ${esc(s.seal_number || '-')} · Failed attempts: ${esc(s.failed_attempts)} · Pickup driver: ${esc(s.pickup_driver_name || '-')}</p>
        <ul class="timeline mb-0">${history.map((h) => `<li>${statusBadge(h.new_status)}
          <div class="small">${esc(h.note || '')}</div><div class="small text-muted">${esc(formatDate(h.created_at))}</div></li>`).join('')}</ul></div>`;
    }
  } catch (err) {
    msg(err.message);
  }
});

$('runBtn').addEventListener('click', async () => {
  const ids = [...document.querySelectorAll('.run-pick:checked')].map((c) => Number(c.value));
  if (ids.length === 0) return msg('Tick at least one "at warehouse" parcel first', 'warning');
  try {
    const result = await api('/admin/delivery-runs', { method: 'POST', body: { driverId: Number($('driverSelect').value), shipmentIds: ids } });
    msg(result.message, 'success');
    loadShipments();
  } catch (err) {
    msg(err.message);
  }
});

async function loadRuns() {
  const { runs } = await api('/admin/delivery-runs');
  $('runsList').innerHTML = runs.length === 0 ? '<p class="text-muted small mb-0">No delivery runs yet.</p>'
    : `<table class="table table-sm"><thead><tr><th>#</th><th>Driver</th><th>Parcels</th><th>Status</th><th>Started</th><th>Completed</th></tr></thead>
      <tbody>${runs.map((r) => `<tr><td>${esc(r.id)}</td><td>${esc(r.driver_name)}</td><td>${esc(r.parcels)}</td>
        <td><span class="badge text-bg-${r.status === 'completed' ? 'success' : 'warning'}">${esc(r.status.replace('_', ' '))}</span></td>
        <td class="small">${esc(formatDate(r.started_at))}</td><td class="small">${esc(formatDate(r.completed_at))}</td></tr>`).join('')}</tbody></table>`;
}

// ---------- Users ----------
async function loadUsers() {
  const { users } = await api('/admin/users');
  $('usersList').innerHTML = `<table class="table table-sm"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead>
    <tbody>${users.map((u) => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${esc(u.role)}</td>
      <td>${u.is_active ? '<span class="badge text-bg-success">active</span>' : '<span class="badge text-bg-secondary">deactivated</span>'}</td>
      <td class="text-end">${u.id === me.id ? '<span class="small text-muted">you</span>'
        : `<button class="btn btn-sm ${u.is_active ? 'btn-outline-danger' : 'btn-outline-success'}" data-user="${u.id}" data-active="${u.is_active ? 0 : 1}" type="button">${u.is_active ? 'Deactivate' : 'Activate'}</button>`}</td>
    </tr>`).join('')}</tbody></table>`;
}

$('usersList').addEventListener('click', async (e) => {
  const id = e.target.dataset.user;
  if (!id) return;
  try {
    const result = await api(`/admin/users/${id}/status`, { method: 'PATCH', body: { isActive: e.target.dataset.active === '1' } });
    msg(result.message, 'success');
    loadUsers();
  } catch (err) {
    msg(err.message);
  }
});

$('staffForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/admin/users', { method: 'POST', body: {
      name: $('sName').value.trim(), email: $('sEmail').value.trim(), phone: $('sPhone').value.trim(),
      password: $('sPassword').value, role: $('sRole').value
    } });
    msg('Staff account created', 'success');
    $('staffForm').reset();
    loadUsers();
    loadDrivers();
  } catch (err) {
    msg(err.message);
  }
});

// ---------- Prices ----------
async function loadPrices() {
  const { rules } = await api('/pricing');
  $('pricesList').innerHTML = `<table class="table table-sm"><thead><tr><th>Rule</th><th>Label</th><th>Amount (EGP)</th><th></th></tr></thead>
    <tbody>${RULES.map(([key, defaultLabel]) => {
      const r = rules.find((x) => x.rule_key === key);
      return `<tr><td class="small"><code>${esc(key)}</code></td>
        <td><input id="label_${key}" class="form-control form-control-sm" value="${esc(r ? r.label : defaultLabel)}" maxlength="100" /></td>
        <td><input id="amount_${key}" type="number" min="0" max="10000" step="0.5" class="form-control form-control-sm" value="${r ? esc(r.amount) : ''}" placeholder="not set" /></td>
        <td class="text-end"><button class="btn btn-sm btn-primary" data-save="${key}" type="button">Save</button>
        ${r ? `<button class="btn btn-sm btn-outline-danger" data-remove="${key}" type="button">Remove</button>` : ''}</td></tr>`;
    }).join('')}</tbody></table>`;
}

$('pricesList').addEventListener('click', async (e) => {
  const { save, remove } = e.target.dataset;
  try {
    if (save) {
      await api(`/admin/pricing/${save}`, { method: 'PUT', body: { label: $(`label_${save}`).value.trim(), amount: Number($(`amount_${save}`).value) } });
      msg('Price saved', 'success');
    }
    if (remove && window.confirm('Remove this price? Quotes that need it will stop working.')) {
      await api(`/admin/pricing/${remove}`, { method: 'DELETE' });
      msg('Price removed', 'success');
    }
    loadPrices();
  } catch (err) {
    msg(err.message);
  }
});

// ---------- Sessions ----------
async function loadSessions() {
  const { sessions } = await api('/admin/sessions');
  $('sessionsList').innerHTML = `<table class="table table-sm"><thead><tr><th>User</th><th>Role</th><th>IP</th><th>Device</th><th>Last seen</th><th>Expires</th><th></th></tr></thead>
    <tbody>${sessions.map((s) => `<tr><td>${esc(s.name)}<div class="small text-muted">${esc(s.email)}</div></td><td>${esc(s.role)}</td>
      <td class="small">${esc(s.ip_address)}</td><td class="small">${esc((s.user_agent || '').slice(0, 40))}</td>
      <td class="small">${esc(formatDate(s.last_seen_at))}</td><td class="small">${esc(formatDate(s.expires_at))}</td>
      <td class="text-end">${s.isCurrent ? '<span class="small text-muted">this device</span>' : ''}${s.isCurrent ? '' : `<button class="btn btn-sm btn-outline-danger" data-revoke="${s.id}" type="button">End session</button>`}</td>
    </tr>`).join('')}</tbody></table>`;
}

$('sessionsList').addEventListener('click', async (e) => {
  const id = e.target.dataset.revoke;
  if (!id) return;
  try {
    const result = await api(`/admin/sessions/${id}/revoke`, { method: 'PATCH' });
    msg(result.message, 'success');
    loadSessions();
  } catch (err) {
    msg(err.message);
  }
});

// ---------- Security log ----------
async function loadLog() {
  const { events } = await api('/admin/security-log?limit=100');
  const warn = ['LOGIN_FAILED', 'ACCOUNT_LOCKED', 'SEAL_MISMATCH', 'DELIVERY_CODE_WRONG', 'LOGIN_BLOCKED', 'PASSWORD_CHANGE_FAILED'];
  $('logList').innerHTML = `<table class="table table-sm"><thead><tr><th>When</th><th>Event</th><th>User</th><th>Details</th><th>IP</th></tr></thead>
    <tbody>${events.map((ev) => `<tr class="${warn.includes(ev.event_type) ? 'table-warning' : ''}">
      <td class="small">${esc(formatDate(ev.created_at))}</td><td><code>${esc(ev.event_type)}</code></td>
      <td class="small">${esc(ev.user_email || '-')}</td><td class="small">${esc(ev.details || '')}</td><td class="small">${esc(ev.ip_address)}</td>
    </tr>`).join('')}</tbody></table>`;
}

// ---------- Start ----------
async function refreshAll() {
  try {
    await Promise.all([loadDashboard(), loadShipments(), loadRuns(), loadUsers(), loadPrices(), loadSessions(), loadLog(), loadDrivers()]);
  } catch (err) {
    msg(err.message);
  }
}

(async () => {
  me = await requireRole('admin');
  if (!me) return;
  renderNav(me);
  setupTabs();
  await refreshAll();
  // Every 10 s check for status changes and refresh the numbers and lists
  pollUpdates((updates) => {
    updates.forEach((u) => toast(`${u.tracking_number} → ${u.status.replace(/_/g, ' ')}`));
    loadDashboard().catch(() => {});
    loadShipments().catch(() => {});
    loadRuns().catch(() => {});
  }, showUpdateState);
})();
