// index.js - home page: public tracking (re-checked every 15 s), price quote, price list

let refreshTimer = null; // re-checks the tracked parcel every 15 seconds
let shownStatus = null;  // the status currently on screen

async function track(trackingNumber, quiet = false) {
  const msg = $('trackMsg');
  const result = $('trackResult');
  msg.innerHTML = '';

  if (!/^PMS-\d{9}$/.test(trackingNumber)) {
    showAlert(msg, 'Tracking numbers look like PMS-123456789');
    return;
  }
  try {
    const data = await api(`/track/${encodeURIComponent(trackingNumber)}`);
    result.innerHTML = `
      <div class="fade-in">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <div><strong>${esc(data.trackingNumber)}</strong> ${data.isExpress ? '<span class="badge text-bg-warning">Express</span>' : ''}</div>
          <div class="small text-muted"><span id="liveDot" class="live-dot"></span><span id="liveText">checking...</span></div>
        </div>
        <p class="mb-2">Status: ${statusBadge(data.status)}</p>
        <p class="small mb-3">From <strong>${esc(data.from)}</strong> to <strong>${esc(data.to)}</strong></p>
        <ul class="timeline">
          ${data.timeline.map((t) => `<li><div>${statusBadge(t.status)}</div>
            <div class="small">${esc(t.note || '')}</div>
            <div class="small text-muted">${esc(formatDate(t.at))}</div></li>`).join('')}
        </ul>
      </div>`;

    // Status changed since we last looked? Tell the user.
    if (quiet && shownStatus && shownStatus !== data.status) {
      toast(`Update: your parcel is now "${data.status.replace(/_/g, ' ')}"`);
    }
    shownStatus = data.status;
    showUpdateState(true);

    // Ask again in 15 seconds (plain HTTP polling, no WebSockets)
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => track(data.trackingNumber, true), 15000);
  } catch (err) {
    if (quiet) {
      showUpdateState(false);
      return;
    }
    result.innerHTML = '';
    showAlert(msg, err.message);
  }
}

$('trackForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const value = $('trackInput').value.trim().toUpperCase();
  shownStatus = null;
  track(value);
});

$('quoteForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const box = $('quoteResult');
  const body = {
    from: { governorate: $('fromGov').value.trim(), city: $('fromCity').value.trim() },
    to: { governorate: $('toGov').value.trim(), city: $('toCity').value.trim() },
    weightKg: Number($('weight').value),
    isExpress: $('express').checked
  };
  if (!body.from.city || !body.to.city) {
    showAlert(box, 'Please choose where the parcel is coming from and going to');
    return;
  }
  try {
    const q = await api('/pricing/quote', { method: 'POST', body });
    box.innerHTML = `<div class="alert alert-success fade-in mb-0">
      <div class="h4 mb-1">${esc(money(q.price))}</div>
      <div class="small">${q.breakdown.map((b) => `${esc(b.rule.replace(/_/g, ' '))}: ${esc(money(b.amount))}`).join(' + ')}</div>
    </div>`;
  } catch (err) {
    showAlert(box, err.message);
  }
});

async function loadPrices() {
  const box = $('priceList');
  try {
    const { rules } = await api('/pricing');
    if (rules.length === 0) {
      box.innerHTML = '<p class="text-muted small mb-0">Prices have not been set yet.</p>';
      return;
    }
    box.innerHTML = `<table class="table table-sm mb-0">
      <thead><tr><th>What</th><th class="text-end">Price</th></tr></thead>
      <tbody>${rules.map((r) => `<tr><td>${esc(r.label)}</td><td class="text-end">${esc(money(r.amount))}</td></tr>`).join('')}</tbody>
    </table>`;
  } catch (err) {
    showAlert(box, err.message);
  }
}

(async () => {
  renderNav(await currentUser());
  loadPrices();
  // Governorate + city dropdowns (fixed list from the server)
  const setFrom = await setupLocationPicker('fromGov', 'fromCity');
  await setupLocationPicker('toGov', 'toCity');
  setFrom('Cairo', 'Nasr City');
  // index.html?track=PMS-123456789 opens straight on that parcel
  const fromLink = new URLSearchParams(window.location.search).get('track');
  if (fromLink) {
    $('trackInput').value = fromLink;
    track(fromLink.toUpperCase());
  }
})();
