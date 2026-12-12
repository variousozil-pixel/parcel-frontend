// signup.js - checks the form in the browser first (quick feedback),
// the server checks everything again (the browser can't be trusted).

const STRONG_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,72}$/;

$('signupForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('name').value.trim();
  const email = $('email').value.trim();
  const phone = $('phone').value.trim();
  const password = $('password').value;
  const confirm = $('confirm').value;

  const errors = {
    nameErr: name.length < 2 ? 'Please enter your name' : '',
    emailErr: !email.includes('@') ? 'Invalid email format' : '',
    phoneErr: phone && !/^\+?\d{8,15}$/.test(phone) ? 'Phone must be 8 to 15 digits' : '',
    passwordErr: !STRONG_PASSWORD.test(password) ? 'Password is not strong enough' : '',
    confirmErr: password !== confirm ? 'Passwords do not match' : ''
  };
  for (const [id, text] of Object.entries(errors)) $(id).innerText = text;
  if (Object.values(errors).some(Boolean)) return;

  try {
    await api('/auth/register', { method: 'POST', body: { name, email, phone, password } });
    window.location.href = 'sender.html';
  } catch (err) {
    showAlert($('signupMsg'), err.message);
  }
});

renderNav(null);
