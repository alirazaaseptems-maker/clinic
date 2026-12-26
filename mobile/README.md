# Clinic patient app

Expo (React Native) app for patients: sign in, book, see and change visits, take waitlist offers, read messages. It uses the same API as the web app.

```bash
cp .env.example .env     # on a real phone, set your Mac's Wi-Fi address here
npm install
npx expo start -c        # scan the QR code with Expo Go (-c picks up .env changes)
```

Staff accounts are sent to the website; this app is for patients only.
