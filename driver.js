// driver.js - pickups (seal the parcel) and deliveries (buyer's code)

const FAIL_REASONS = {
  not_home: 'Recipient not home',
  no_answer: 'No answer on the phone',
  wrong_address: 'Address not found',
  refused: 'Recipient refused'
};

function jobCard(j) {
  if (j.job === 'pickup') {
    return `<div class="col-md-6"><div class="card card-body h-100">
      <div class="d-flex justify-content-between"><strong>Pickup · ${esc(j.tracking_number)}</strong>${statusBadge(j.status)}</div>
      <p class="small mb-2">Collect from: ${esc(`${j.pickup_street}, ${j.pickup_building}, ${j.pickup_city}`)}<br>
      Phone: ${esc(j.pickup_phone)} · ${esc(Number(j.weight_kg))} kg ${j.is_express ? '· <strong>Express</strong>' : ''}</p>
      ${j.status === 'assigned' ? `
        <label class="form-label small" for="seal${j.id}">Seal number on the company bag</label>
        <div class="d-flex gap-2"><input id="seal${j.id}" class="form-control" placeholder="SEAL-00123" maxlength="30" />
        <button class="btn btn-primary" data-pickup="${j.id}" type="button">Picked up</button></div>`
      : `<button class="btn btn-warning" data-transit="${j.id}" type="button">On the way to the warehouse</button>`}
    </div></div>`;
  }
  return `<div class="col-md-6"><div class="card card-body h-100">
    <div class="d-flex justify-content-between"><strong>Delivery · ${esc(j.tracking_number)}</strong>${statusBadge(j.status)}</div>
    <p class="small mb-2">Deliver to: ${esc(j.recipient_name)}<br>
    ${esc(`${j.recipient_street}, ${j.recipient_building}, ${j.recipient_city}`)}<br>Phone: ${esc(j.recipient_phone)}</p>
    <label class="form-label small" for="code${j.id}">Code from the recipient</label>
    <div class="d-flex gap-2 mb-2"><input id="code${j.id}" class="form-control" inputmode="numeric" maxlength="4" placeholder="4 digits" />
    <button class="btn btn-success" data-deliver="${j.id}" type="button">Delivered</button></div>
    <div class="d-flex gap-2"><select id="reason${j.id}" class="form-select form-select-sm">
      ${Object.entries(FAIL_REASONS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select>
    <button class="btn btn-sm btn-outline-danger text-nowrap" data-fail="${j.id}" type="button">Could not deliver</button></div>
  </div></div>`;
}

async function loadJobs() {
  try {
    const { jobs } = await api('/driver/shipments');
    $('jobs').innerHTML = jobs.length === 0
      ? '<p class="text-muted">No jobs right now.</p>'
      : jobs.map(jobCard).join('');
  } catch (err) {
    showAlert($('driverMsg'), err.message);
  }
}

$('jobs').addEventListener('click', async (e) => {
  const d = e.target.dataset;
  try {
    let result;
    if (d.pickup) {
      result = await api(`/driver/shipments/${d.pickup}/pickup`, { method: 'PATCH', body: { sealNumber: $(`seal${d.pickup}`).value.trim() } });
    } else if (d.transit) {
      result = await api(`/driver/shipments/${d.transit}/in-transit`, { method: 'PATCH' });
    } else if (d.deliver) {
      result = await api(`/driver/shipments/${d.deliver}/deliver`, { method: 'PATCH', body: { confirmationCode: $(`code${d.deliver}`).value.trim() } });
    } else if (d.fail) {
      result = await api(`/driver/shipments/${d.fail}/fail`, { method: 'PATCH', body: { reason: $(`reason${d.fail}`).value } });
    } else return;
    showAlert($('driverMsg'), result.message, 'success');
    loadJobs();
  } catch (err) {
    showAlert($('driverMsg'), err.message);
  }
});

$('refreshBtn').addEventListener('click', loadJobs);

(async () => {
  const user = await requireRole('driver');
  if (!user) return;
  renderNav(user);
  loadJobs();
  // Every 10 s check whether a new job was given to me
  pollUpdates((updates) => {
    updates.forEach((u) => toast(`${u.tracking_number}: ${u.status.replace(/_/g, ' ')}`));
    loadJobs();
  }, showUpdateState);
})();
