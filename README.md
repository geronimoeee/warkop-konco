<div align="center">

# Warkop Konco

[![Live demo](https://img.shields.io/badge/LIVE_DEMO-warkop--konco.vercel.app-d2ff00?style=for-the-badge&labelColor=111111)](https://warkop-konco.vercel.app)

![Expo](https://img.shields.io/badge/Expo-111111?style=flat-square&logo=expo&logoColor=d2ff00)
![React Native](https://img.shields.io/badge/React%20Native-111111?style=flat-square&logo=react&logoColor=d2ff00)
![TypeScript](https://img.shields.io/badge/TypeScript-111111?style=flat-square&logo=typescript&logoColor=d2ff00)
![Firebase](https://img.shields.io/badge/Firebase-111111?style=flat-square&logo=firebase&logoColor=d2ff00)
![Vercel](https://img.shields.io/badge/Vercel-111111?style=flat-square&logo=vercel&logoColor=d2ff00)

**A coffee shop ordering app with one side for customers and one for staff.**

</div>

---
## Screenshots

Taken from the web version with sample data.

<img src="docs/screenshots/cover.webp" alt="Customer home, drink builder and admin dashboard" width="100%">

## Features

- Build your own drink, with the glass filling layer by layer
- Order for pickup, dine in at a table or delivery
- Live order tracking from received to ready
- Cash payment, or online payment through Midtrans when the shop enables it
- Vouchers, loyalty points and member levels
- Separate screens for admin, barista and waiter
- Staff attendance checked against the shop location and shift hours
- Cash drawer check, ingredient stock and sales reports

## Architecture

- **One codebase** with Expo and Expo Router for phones and the browser
- **Realtime sync** of menu, orders and stock through Cloud Firestore
- **Server-side pricing:** prices sent by the client are not trusted. A Vercel function reads the official menu and recalculates price, delivery fee, discount and points before saving an order
- **Role rules:** `firestore.rules` limits what each role can read and change

## Run it locally

```bash
npm install
npm run web
```

Create a `.env` file first with your own Firebase project:

```ini
EXPO_PUBLIC_FIREBASE_API_KEY=
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=
EXPO_PUBLIC_FIREBASE_PROJECT_ID=
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
EXPO_PUBLIC_FIREBASE_APP_ID=
EXPO_PUBLIC_API_URL=
```

The server functions read these from the hosting environment. Never commit them:

| Variable | Purpose |
| --- | --- |
| `FIREBASE_SERVICE_ACCOUNT` | Firebase Admin key, as JSON or base64 |
| `MIDTRANS_SERVER_KEY` | Midtrans server key |
| `MIDTRANS_PRODUCTION` | Switch from sandbox to production |
| `SITE_URL` | Address of the deployed site |

API tests are in `server/uji-api.mts`. They run against the Firebase emulators (Firestore on port 8185, Auth on 9099) and a fake Midtrans, not the real services.

## Structure

```text
.
├── api/              Vercel function endpoints
├── server/           Order, price and payment logic, and tests
├── src/
│   ├── app/          Screens (Expo Router)
│   ├── components/   UI components
│   ├── lib/          Helpers
│   └── store/        State (Zustand)
└── firestore.rules   Security rules
```

## Author

**Kaka Anditya Pambayung** · [Portfolio](https://my-porto-kk.vercel.app) · [GitHub](https://github.com/geronimoeee)

## Copyright

© 2026 Kaka Anditya Pambayung. All rights reserved. The code is published to be viewed and studied; copying, modifying or redistributing it requires written permission. See [LICENSE](LICENSE). Third-party libraries keep their own licenses.
