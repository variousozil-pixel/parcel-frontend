// login.js - same flow as the lab's login.js, then go to the page for the user's role

$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const email = $('loginEmail').value.trim();
  const password = $('loginPassword').value; // never trim passwords
  let valid = true;

  if (!email.includes('@')) {
    $('loginEmailErr').innerText = 'Invalid email format';
    valid = false;
  } else $('loginEmailErr').innerText = '';

  if (!password) {
    $('loginPassErr').innerText = 'Password is required';
    valid = false;
  } else $('loginPassErr').innerText = '';

  if (!valid) return;

  try {
    // The server answers with a Set-Cookie (HttpOnly, Secure, SameSite=Strict).
    // JavaScript never sees the session ID - the browser keeps it.
    const { user } = await api('/auth/login', { method: 'POST', body: { email, password } });
    window.location.href = homeFor(user.role);
  } catch (err) {
    showAlert($('loginMsg'), err.message);
  }
});

(async () => {
  // Already logged in? Go straight to the dashboard.
  const user = await currentUser();
  if (user) window.location.href = homeFor(user.role);
  renderNav(null);
})();
