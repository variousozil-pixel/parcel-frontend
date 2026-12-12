// config.js - shared by every page (same idea as the lab's frontend-base config.js)
//
// The backend serves these pages itself, so the website and the API share ONE
// HTTPS address. That is why API is just a path: the secure, SameSite=Strict
// login cookie is sent automatically and no CORS is needed.
const API = '/api/v1';

// Short way to get an element by its id
const $ = (id) => document.getElementById(id);

// Escape text before putting it in innerHTML (prevents XSS).
// Everything that comes from the server or the user goes through this.
function esc(value) {
  const d = document.createElement('div');
  d.textContent = value ?? '';
  return d.innerHTML;
}

// Calls the API and returns the JSON. Throws an Error with the server's message.
async function api(path, { method = 'GET', body } = {}) {
  const options = { method, credentials: 'same-origin', headers: {} };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(API + path, options);
  } catch (err) {
    throw new Error('Could not connect to the server. Is the backend running?');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.message || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return data;
}

// Each role has its own main page.
function homeFor(role) {
  return { sender: 'sender.html', driver: 'driver.html', warehouse: 'warehouse.html', admin: 'admin.html' }[role] || 'index.html';
}

// Returns the logged-in user, or null. Never redirects.
async function currentUser() {
  try {
    return (await api('/auth/me')).user;
  } catch {
    return null;
  }
}

// Page guard: must be logged in with one of these roles, otherwise go elsewhere.
// (The server checks the role again on every request - this is only for the UI.)
async function requireRole(...roles) {
  const user = await currentUser();
  if (!user) {
    window.location.href = 'login.html';
    return null;
  }
  if (roles.length && !roles.includes(user.role)) {
    window.location.href = homeFor(user.role);
    return null;
  }
  return user;
}

async function logout() {
  await api('/auth/logout', { method: 'POST' }).catch(() => {});
  window.location.href = 'login.html';
}

// Top navigation bar, filled into <nav id="nav">.
function renderNav(user) {
  const nav = document.getElementById('nav');
  if (!nav) return;
  const right = user
    ? `<a class="nav-link" href="${homeFor(user.role)}">My dashboard</a>
       <a class="nav-link" href="account.html">Account</a>
       <span class="navbar-text text-white-50 small mx-2">${esc(user.name)} (${esc(user.role)})</span>
       <button class="btn btn-sm btn-outline-light" id="logoutBtn" type="button">Log out</button>`
    : `<a class="nav-link" href="login.html">Log in</a>
       <a class="btn btn-sm btn-warning ms-2" href="signup.html">Sign up</a>`;
  nav.innerHTML = `
    <div class="container d-flex flex-wrap align-items-center justify-content-between py-2">
      <a class="navbar-brand fw-bold text-white" href="index.html">📦 Parcel<span class="text-warning">MS</span></a>
      <div class="d-flex flex-wrap align-items-center gap-1">${right}</div>
    </div>`;
  const btn = document.getElementById('logoutBtn');
  if (btn) btn.addEventListener('click', logout);
}

// Shows a Bootstrap alert inside an element.
function showAlert(element, message, type = 'danger') {
  element.innerHTML = `<div class="alert alert-${type} py-2 mb-2">${esc(message)}</div>`;
}

// Coloured badge for a shipment status.
const STATUS_COLOURS = {
  requested: 'secondary', assigned: 'info', picked_up: 'primary', in_transit: 'primary',
  at_warehouse: 'dark', out_for_delivery: 'warning', delivered: 'success',
  delivery_failed: 'danger', returned: 'danger', cancelled: 'secondary'
};
function statusBadge(status) {
  const colour = STATUS_COLOURS[status] || 'secondary';
  return `<span class="badge text-bg-${colour}">${esc(String(status).replace(/_/g, ' '))}</span>`;
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : '';
}

function money(value) {
  return `${Number(value).toFixed(2)} EGP`;
}

// "Live" updates using plain HTTP (the module does not allow WebSockets).
// Every few seconds we ask GET /api/v1/notifications?after=<last id seen>.
// The server answers with any parcel status changes this user may see.
// Checks are skipped while the browser tab is hidden, to save requests.
function pollUpdates(onUpdates, onState, everyMs = 10000) {
  let lastId = null;
  let timer;
  const check = async () => {
    if (!document.hidden) {
      try {
        const data = await api(`/notifications${lastId === null ? '' : `?after=${lastId}`}`);
        if (lastId !== null && data.updates.length > 0) onUpdates(data.updates);
        lastId = data.latestId;
        if (onState) onState(true);
      } catch {
        if (onState) onState(false);
      }
    }
    timer = setTimeout(check, everyMs);
  };
  check();
  return { stop: () => clearTimeout(timer) };
}

// Shows "auto-updating" with a green dot while the checks are working.
function showUpdateState(on) {
  const dot = $('liveDot');
  const text = $('liveText');
  if (dot) dot.classList.toggle('on', on);
  if (text) text.textContent = on ? 'auto-updating' : 'offline';
}

// Small pop-up message in the corner (used for live updates).
function toast(message) {
  let box = document.getElementById('toastBox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toastBox';
    box.className = 'toast-box';
    document.body.appendChild(box);
  }
  const item = document.createElement('div');
  item.className = 'alert alert-info shadow-sm py-2 mb-2';
  item.textContent = message;
  box.appendChild(item);
  setTimeout(() => item.remove(), 6000);
}

// Simple tabs without Bootstrap's JavaScript: buttons with data-tab="sectionId".
function setupTabs() {
  const buttons = document.querySelectorAll('[data-tab]');
  const show = (id) => {
    buttons.forEach((b) => b.classList.toggle('active', b.dataset.tab === id));
    document.querySelectorAll('.tab-section').forEach((s) => s.classList.toggle('d-none', s.id !== id));
  };
  buttons.forEach((b) => b.addEventListener('click', () => show(b.dataset.tab)));
  if (buttons.length) show(buttons[0].dataset.tab);
}

// ---------- Governorate + city dropdowns ----------
// The places we deliver to come from the server (GET /locations), so the
// sender can only pick real ones. Choosing a governorate fills the city list.
let locationsRequest = null;
async function setupLocationPicker(govId, cityId) {
  if (!locationsRequest) locationsRequest = api('/locations').then((data) => data.locations);
  const locations = await locationsRequest;
  const gov = $(govId);
  const city = $(cityId);
  const options = (items, first) => `<option value="">${first}</option>`
    + items.map((item) => `<option value="${esc(item)}">${esc(item)}</option>`).join('');

  gov.innerHTML = options(Object.keys(locations), 'Choose governorate');
  const fillCities = () => {
    const cities = locations[gov.value] || [];
    city.innerHTML = options(cities, 'Choose city');
    city.disabled = cities.length === 0;
  };
  gov.addEventListener('change', fillCities);
  fillCities();

  // Returned function sets both dropdowns, e.g. when editing a saved address
  return (governorate = '', cityName = '') => {
    gov.value = governorate;
    fillCities();
    city.value = cityName;
  };
}
