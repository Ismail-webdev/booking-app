# Spindle: online booking for a service business

Customers book a repair online; staff run the day from a schedule. The bike workshop is fictional, built as a demo.

![Booking page](screenshots/booking.png)
![Staff schedule](screenshots/schedule.png)

**Built with** React, TypeScript, React Router, Vite, Node, Express, SQLite and Vitest.

## Features

- Customers choose a job, see only times that fit it, book, and cancel from a private link
- Two people can't book the same time
- Staff see a day schedule, search and filter bookings, and mark jobs completed, missed or cancelled
- Staff add, edit, price and hide services; existing bookings keep their agreed price
- Works on phones

## Run it

Needs Node 22.13 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open the address Vite prints (normally http://localhost:5173). Staff sign-in: `/admin`, password `demo1234`.

`npm test` runs the API tests. `npm run typecheck` checks the types.

## Put it online

Use a host that runs Node. Build command: `npm install --include=dev && npm run build`. Start command: `npm start`.

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | Set to `production` (cookies then need HTTPS, and one proxy is trusted) |
| `DEMO_MODE` | `1` adds sample bookings and shows the demo password hint |
| `ADMIN_PASSWORD` | Staff password. Required unless `DEMO_MODE=1`; leave it unset for a demo |
| `SESSION_SECRET` | Long random text, so restarts don't sign staff out |
| `SHOP_TIMEZONE` | Defaults to `Europe/London` |
| `DATABASE_PATH` | Defaults to `data/shop.db`. Needs a persistent disk to survive redeploys |

## Not included

Email confirmations, online payment, separate staff accounts, and more than one job at a time. Opening hours are set in `server/slots.ts`.
