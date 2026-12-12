// account.js - any logged-in user: edit own name/phone, change own password

(async () => {
  const user = await requireRole();
  if (!user) return;
  renderNav(user);
  $('accountInfo').textContent = `${user.email} · ${user.role}`;
  $('pName').value = user.name;
  $('pPhone').value = user.phone || '';
})();

$('profileForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const { user } = await api('/users/me', { method: 'PATCH', body: { name: $('pName').value.trim(), phone: $('pPhone').value.trim() } });
    showAlert($('accountMsg'), 'Profile saved', 'success');
    renderNav(user);
  } catch (err) {
    showAlert($('accountMsg'), err.message);
  }
});

$('passwordForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const result = await api('/users/me/password', { method: 'PATCH', body: {
      currentPassword: $('currentPassword').value, newPassword: $('newPassword').value
    } });
    $('passwordForm').reset();
    showAlert($('accountMsg'), result.message, 'success');
  } catch (err) {
    showAlert($('accountMsg'), err.message);
  }
});
