# Parcel Management System - Frontend

The website for the Parcel Management System (KH5041CMD Internet and Web Technologies coursework).
It follows the layout of the module's `frontend-base` template: plain HTML pages, one JavaScript file
per page, a shared `config.js` (API address and the `esc()` helper that stops XSS) and `style.css`.
Bootstrap 5 is used for the layout and is loaded from the jsDelivr CDN with an integrity hash.

## Pages

| Page | Who | What it does |
|------|-----|--------------|
| `index.html` | Anyone | Track a parcel by its tracking number (the page re-checks it every 15 seconds), get a price quote, see the price list |
| `login.html`, `signup.html` | Anyone | Log in (any role) or create a sender account |
| `sender.html` | Senders | Book a pickup, follow parcels (auto-updating), cancel before pickup, manage pickup addresses |
| `driver.html` | Drivers | Pick up and seal parcels, deliver them with the buyer's 4-digit code, report failed deliveries |
| `warehouse.html` | Warehouse staff | Check parcels in after checking the seal number |
| `admin.html` | Admins | Dashboard, assign drivers, delivery runs, users, prices, active sessions, security log |
| `account.html` | Everyone logged in | Edit name/phone and change password |

## How it runs

The backend (`parcel-backend`) serves these files itself, so the pages and the API share **one HTTPS
address**. This means the secure session cookie (HttpOnly, Secure, SameSite=Strict) works without CORS. In the backend's `.env` set `FRONTEND_DIR` to this folder,
start the backend and open `https://127.0.0.1:5000`.

## Automatic updates (no WebSockets)

WebSockets are not allowed in this module, so updates use plain HTTP polling: every 10 seconds the
dashboards call `GET /api/v1/notifications?after=<last id>` and show a message for any parcel that
changed. The public tracking page re-loads the parcel every 15 seconds. Checks pause while the
browser tab is hidden.

## Security

No passwords or session IDs are stored in the browser: the login cookie is HttpOnly, so JavaScript
cannot read it. All text from the server is escaped with `esc()` before it is shown.
