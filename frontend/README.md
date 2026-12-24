# Ms Q: Restaurant Reservation Platform (Frontend)

React single-page app for a multi-restaurant reservation platform. Customers browse
restaurants, reserve a table, pre-order a meal and pay. Restaurant owners manage their
restaurants, menu and reservations, and see reports. An assistant answers questions and
helps people find their way around the app.

Backend: FastAPI + MySQL ([link to the backend README]).
Live demo: [URL, once deployed]

![Home](../docs/screenshots/home_page.png)

## Features

**Customers**
- Browse and search restaurants; see menus, ratings and reviews
- Book a table in three steps: details (with allergies and requests), optional menu
  pre-order, then payment with a reference number on the receipt
- My reservations: cancel, finish an unpaid payment, and review after the visit

**Restaurant owners**
- Owner registration (invite code required)
- Create and edit restaurants; manage categories, dishes and availability
- Reservations table with status changes; overview stats, weekly chart and CSV export

**Assistant**
- Chat panel backed by read-only tools on the server; it can offer links to pages in the app

## Tech

React, Vite, React Router, plain CSS with variables, Vitest and React Testing Library.

## Run it locally

Requires Node.js 20+ and the backend running (see its README).

```bash
npm install
cp .env.example .env     # set VITE_API_URL, e.g. http://localhost:8000
npm run dev              # http://localhost:5173
```

The backend must list your frontend address in its `CORS_ORIGINS` setting.

| Script | What it does |
|---|---|
| `npm run dev` | Development server with live reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the test suite |

`VITE_API_URL` is baked into the build and is public. It must never hold a secret.

## How it talks to the backend

Every request goes through `src/api.js`, which adds the token, turns error responses into
readable messages and clears an expired session on a 401.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/register/res-admin`, `POST /auth/login`, `GET /auth/me` |
| Restaurants | `GET /restaurants/`, `GET /restaurants/{id}`, `GET /restaurants/mine`, `POST` and `PUT` |
| Menu | `/restaurants/{id}/categories/` and `/restaurants/{id}/items/` |
| Booking | `POST /reservations/`, `POST /orders/`, `POST /payments/` |
| Customer | `GET /reservations/`, `PUT /reservations/{id}/cancel`, `POST /reviews`, `GET /restaurants/{id}/reviews` |
| Owner | `GET /reservations/restaurant/{id}`, `PUT /reservations/{id}/status`, stats, weekly stats, CSV export |
| Assistant | `POST /assistant/chat` |

## Security decisions

- **The backend is the authority.** Hiding a button or redirecting a route is only a
  convenience; roles and ownership are enforced by the API on every request.
- **Sessions:** the token lives in `localStorage` for simplicity. The trade-off is that a
  script injected into the page could read it, so the app never renders untrusted HTML. An
  httpOnly cookie is the stricter alternative.
- **Assistant output is untrusted.** Replies are shown as plain text, navigation targets are
  checked against an allowlist of known routes, and moving to a page needs a click.
- **Payments are a demo.** The card form is validated in the browser only; card details are
  never sent to the server or stored. The backend receives just a reservation id. A real
  version would use a payment provider's hosted checkout.
- **Prices are never sent by the client.** Orders carry item ids and quantities; the server
  calculates the amounts.

## Testing

`npm test` runs unit and component tests covering the API client, route protection, the login
form, the menu step and its totals, the card form and payment flow, the restaurant page's
review states, date formatting, and the assistant panel (request shape, history rules, route
allowlist, plain-text rendering). The tests use a fake backend, so they check the frontend's
logic, not the agreement between frontend and backend, which I checked by hand against the API.

## Known limitations

- Payments are simulated; the reference number is only shown on the receipt screen
- No opening hours yet, so any time can be booked
- Dishes can have photos by URL; restaurants have none
- Search filters the already loaded list in the browser
- The assistant is read-only: it cannot book or cancel

## Screenshots

| | |
|---|---|
| ![Restaurant](../docs/screenshots/restaurant.png) | ![Menu](../docs/screenshots/booking-menu.png) |
| ![Payment](../docs/screenshots/payment.png) | ![Receipt](../docs/screenshots/receipt.png) |
| ![Reservations](../docs/screenshots/my-reservations.png) | ![Admin](../docs/screenshots/admin-overview.png) |
| ![Assistant](../docs/screenshots/assistant.png) | ![Mobile](../docs/screenshots/mobile-home.png) |
