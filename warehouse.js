// warehouse.js - check parcels in after verifying the seal number

async function loadWarehouse() {
  try {
    const { shipments } = await api('/warehouse/shipments');
    const arriving = shipments.filter((s) => s.status !== 'at_warehouse');
    const inStock = shipments.filter((s) => s.status === 'at_warehouse');

    $('arriving').innerHTML = arriving.length === 0 ? '<p class="text-muted small mb-0">Nothing arriving.</p>'
      : `<table class="table table-sm"><thead><tr><th>Tracking</th><th>Status</th><th>Sender</th><th>To</th><th>Seal number</th></tr></thead>
        <tbody>${arriving.map((s) => `<tr>
          <td>${esc(s.tracking_number)}</td><td>${statusBadge(s.status)}</td><td>${esc(s.sender_name)}</td>
          <td>${esc(`${s.recipient_city}, ${s.recipient_governorate}`)}</td>
          <td><div class="d-flex gap-2"><input id="seal${s.id}" class="form-control form-control-sm" placeholder="SEAL-00123" maxlength="30" />
          <button class="btn btn-sm btn-primary" data-checkin="${s.id}" type="button">Check in</button></div></td>
        </tr>`).join('')}</tbody></table>`;

    $('inStock').innerHTML = inStock.length === 0 ? '<p class="text-muted small mb-0">Warehouse is empty.</p>'
      : `<table class="table table-sm"><thead><tr><th>Tracking</th><th>To</th><th>Weight</th><th>Express</th><th>Since</th></tr></thead>
        <tbody>${inStock.map((s) => `<tr><td>${esc(s.tracking_number)}</td>
          <td>${esc(`${s.recipient_city}, ${s.recipient_governorate}`)}</td><td>${esc(Number(s.weight_kg))} kg</td>
          <td>${s.is_express ? 'Yes' : ''}</td><td class="small">${esc(formatDate(s.updated_at))}</td></tr>`).join('')}</tbody></table>`;
  } catch (err) {
    showAlert($('whMsg'), err.message);
  }
}

$('arriving').addEventListener('click', async (e) => {
  const id = e.target.dataset.checkin;
  if (!id) return;
  try {
    const result = await api(`/warehouse/shipments/${id}/check-in`, { method: 'PATCH', body: { sealNumber: $(`seal${id}`).value.trim() } });
    showAlert($('whMsg'), result.message, 'success');
    loadWarehouse();
  } catch (err) {
    showAlert($('whMsg'), err.message);
  }
});

(async () => {
  const user = await requireRole('warehouse');
  if (!user) return;
  renderNav(user);
  loadWarehouse();
  // Every 10 s check for status changes, so arriving parcels appear by themselves
  pollUpdates(() => loadWarehouse(), showUpdateState);
})();
