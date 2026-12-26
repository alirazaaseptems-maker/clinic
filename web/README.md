# Clinic web app

Next.js app for patients, the front desk, doctors and the owner. It talks to the API in `../backend`.

```bash
cp .env.example .env.local
npm install
npm run dev     # http://localhost:3000
```

Pages: `/patient` (book), `/patient/visits`, `/patient/messages`, `/desk` (today), `/desk/book`, `/desk/waitlist`, `/desk/hours`, `/doctor`, `/doctor/hours`, `/owner` (report), `/owner/staff`.
