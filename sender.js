// sender.js - a seller's dashboard: book pickups, follow parcels live, manage addresses

let addresses = [];
let setAddressPlace = () => {};   // fills the address form's dropdowns
let setRecipientPlace = () => {}; // fills the booking form's dropdowns

// ---------- Pickup addresses (Create, Read, Update, Delete) ----------
async function loadAddresses() {
  try {
    ({ addresses } = await api('/addresses'));
  } catch (err) {
    showAlert($('addressMsg'), err.message);
    return;
  }
  $('addressList').innerHTML = addresses.length === 0
    ? '<p class="text-muted small">No addresses yet. Add the place where the driver should collect your parcels.</p>'
    : `<table class="table table-sm">
        <thead><tr><th>Label</th><th>Address</th><th>Phone</th><th></th></tr></thead>
        <tbody>${addresses.map((a) => `<tr>
          <td>${esc(a.label)}</td>
          <td>${esc(`${a.street}, ${a.building}, ${a.city}, ${a.governorate}`)}</td>
          <td>${esc(a.contact_phone)}</td>
          <td class="text-end">
            <button class="btn btn-sm btn-outline-secondary" data-edit="${a.id}" type="button">Edit</button>
            <button class="btn btn-sm btn-outline-danger" data-delete="${a.id}" type="button">Delete</button>
          </td></tr>`).join('')}</tbody></table>`;

  // The booking form's pickup list
  $('pickupAddress').innerHTML = addresses.length === 0
    ? '<option value="">Add a pickup address first</option>'
    : addresses.map((a) => `<option value="${a.id}">${esc(`${a.label} - ${a.city}, ${a.governorate}`)}</option>`).join('');
}

$('addressList').addEventListener('click', async (e) => {
  const editId = e.target.dataset.edit;
  const deleteId = e.target.dataset.delete;
  if (editId) {
    const a = addresses.find((x) => String(x.id) === editId);
    $('addressId').value = a.id;
    $('aLabel').value = a.label; setAddressPlace(a.governorate, a.city);
    $('aStreet').value = a.street; $('aBuilding').value = a.building; $('aPhone').value = a.contact_phone;
    $('addressFormTitle').textContent = 'Edit address';
    $('addressCancel').classList.remove('d-none');
  }
  if (deleteId && window.confirm('Delete this address?')) {
    try {
      await api(`/addresses/${deleteId}`, { method: 'DELETE' });
      showAlert($('addressMsg'), 'Address deleted', 'success');
      loadAddresses();
    } catch (err) {
      showAlert($('addressMsg'), err.message);
    }
  }
});

function resetAddressForm() {
  $('addressForm').reset();
  setAddressPlace();
  $('addressId').value = '';
  $('addressFormTitle').textContent = 'Add an address';
  $('addressCancel').classList.add('d-none');
}
$('addressCancel').addEventListener('click', resetAddressForm);

$('addressForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = {
    label: $('aLabel').value.trim(), governorate: $('aGov').value, city: $('aCity').value,
    street: $('aStreet').value.trim(), building: $('aBuilding').value.trim(), contactPhone: $('aPhone').value.trim()
  };
  const id = $('addressId').value;
  try {
    await api(id ? `/addresses/${id}` : '/addresses', { method: id ? 'PUT' : 'POST', body });
    showAlert($('addressMsg'), id ? 'Address updated' : 'Address saved', 'success');
    resetAddressForm();
    loadAddresses();
  } catch (err) {
    showAlert($('addressMsg'), err.message);
  }
});

// ---------- Book a shipment ----------
function readBooking() {
  return {
    pickupAddressId: Number($('pickupAddress').value),
    weightKg: Number($('weightKg').value),
    isExpress: $('isExpress').checked,
    description: $('description').value.trim(),
    recipient: {
      name: $('rName').value.trim(), phone: $('rPhone').value.trim(), governorate: $('rGov').value,
      city: $('rCity').value, street: $('rStreet').value.trim(), building: $('rBuilding').value.trim()
    }
  };
}

$('quoteBtn').addEventListener('click', async () => {
  const b = readBooking();
  const pickup = addresses.find((a) => a.id === b.pickupAddressId);
  if (!pickup || !b.recipient.governorate || !b.recipient.city) {
    showAlert($('bookQuote'), 'Choose a pickup address and the buyer\'s governorate and city first', 'warning');
    return;
  }
  try {
    const q = await api('/pricing/quote', {
      method: 'POST',
      body: { from: pickup, to: b.recipient, weightKg: b.weightKg, isExpress: b.isExpress }
    });
    showAlert($('bookQuote'), `Price: ${money(q.price)} (${q.zone.replace('_', ' ')})`, 'info');
  } catch (err) {
    showAlert($('bookQuote'), err.message);
  }
});

$('bookForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  // New senders have no saved address yet: explain what to do instead of a technical error
  if (addresses.length === 0) {
    showAlert($('bookMsg'), 'Add a pickup address first in the "Pickup addresses" tab, then come back to book.', 'warning');
    return;
  }
  try {
    const { shipment } = await api('/shipments', { method: 'POST', body: readBooking() });
    $('bookForm').reset();
    setRecipientPlace();
    $('bookQuote').innerHTML = '';
    $('bookMsg').innerHTML = `<div class="alert alert-success fade-in">
      <strong>Booked!</strong> Tracking number <strong>${esc(shipment.trackingNumber)}</strong>, price ${esc(money(shipment.price))}.<br>
      Give your buyer the tracking number and this delivery code:
      <span class="code-box">${esc(shipment.confirmationCode)}</span><br>
      <span class="small">The driver can only hand over the parcel when the buyer tells them this code.</span>
    </div>`;
    loadShipments();
  } catch (err) {
    showAlert($('bookMsg'), err.message);
  }
});

// ---------- My shipments ----------
async function loadShipments() {
  try {
    const { shipments } = await api('/shipments');
    $('shipmentsList').innerHTML = shipments.length === 0
      ? '<p class="text-muted small mb-0">No shipments yet. Use "Book a pickup" to send your first parcel.</p>'
      : `<table class="table table-sm">
          <thead><tr><th>Tracking</th><th>Status</th><th>To</th><th>Price</th><th>Booked</th><th></th></tr></thead>
          <tbody>${shipments.map((s) => `<tr>
            <td><a href="index.html?track=${encodeURIComponent(s.tracking_number)}">${esc(s.tracking_number)}</a></td>
            <td>${statusBadge(s.status)}</td>
            <td>${esc(`${s.recipient_name}, ${s.recipient_city}`)}</td>
            <td>${esc(money(s.price))}</td>
            <td class="small">${esc(formatDate(s.created_at))}</td>
            <td class="text-end">
              <button class="btn btn-sm btn-outline-secondary" data-view="${s.id}" type="button">Details</button>
              ${['requested', 'assigned'].includes(s.status)
                ? `<button class="btn btn-sm btn-outline-danger" data-cancel="${s.id}" type="button">Cancel</button>` : ''}
            </td></tr>`).join('')}</tbody></table>`;
  } catch (err) {
    showAlert($('shipmentsMsg'), err.message);
  }
}

$('shipmentsList').addEventListener('click', async (e) => {
  const viewId = e.target.dataset.view;
  const cancelId = e.target.dataset.cancel;
  try {
    if (viewId) {
      const { shipment: s, history } = await api(`/shipments/${viewId}`);
      $('shipmentDetails').innerHTML = `<div class="card card-body bg-light fade-in">
        <h2 class="h6">${esc(s.trackingNumber)} ${statusBadge(s.status)}</h2>
        <p class="small mb-1">Delivery code for the buyer: <span class="code-box">${esc(s.confirmationCode)}</span></p>
        <p class="small mb-1">Seal number: ${esc(s.sealNumber || 'not sealed yet')} · Pickup driver: ${esc(s.pickupDriver || 'not assigned yet')}</p>
        <p class="small mb-2">To: ${esc(`${s.recipient.name}, ${s.recipient.street}, ${s.recipient.building}, ${s.recipient.city}`)}</p>
        <ul class="timeline mb-0">${history.map((h) => `<li>${statusBadge(h.new_status)}
          <div class="small">${esc(h.note || '')}</div><div class="small text-muted">${esc(formatDate(h.created_at))}</div></li>`).join('')}</ul>
      </div>`;
    }
    if (cancelId && window.confirm('Cancel this shipment?')) {
      await api(`/shipments/${cancelId}/cancel`, { method: 'PATCH' });
      showAlert($('shipmentsMsg'), 'Shipment cancelled', 'success');
      loadShipments();
    }
  } catch (err) {
    showAlert($('shipmentsMsg'), err.message);
  }
});

// ---------- Start ----------
(async () => {
  const user = await requireRole('sender');
  if (!user) return;
  renderNav(user);
  setupTabs();
  setAddressPlace = await setupLocationPicker('aGov', 'aCity');
  setRecipientPlace = await setupLocationPicker('rGov', 'rCity');
  await loadAddresses();
  loadShipments();

  // Every 10 s ask the server whether any of MY parcels changed (HTTP polling)
  pollUpdates((updates) => {
    updates.forEach((u) => toast(`${u.tracking_number} is now "${u.status.replace(/_/g, ' ')}"`));
    loadShipments();
  }, showUpdateState);
})();
