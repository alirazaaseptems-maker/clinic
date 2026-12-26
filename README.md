# Clinic appointment system

A plain booking system for a clinic, with no AI. Patients book a free slot with a doctor, get reminders, and cancel or move their visit themselves. Cancelled slots go to the waitlist automatically. The front desk adds walk-ins and phone bookings in the same schedule, doctors see their day, and the owner gets a morning report.

This project is separate from the LMS. It has its own folder, its own MySQL container (`clinic-mysql`, port 3307) and its own ports (API 4000, web 3000).

| Folder | What it is | Stack |
| --- | --- | --- |
| `backend/` | API, rules and timed jobs | NestJS 12, TypeORM, MySQL 8.4 |
| `web/` | Web app for patients, front desk, doctors and owner | Next.js 16 (App Router) |
| `mobile/` | Patient app for Android and iPhone | Expo SDK 58, React Native |
| `docker-compose.yml` | MySQL for this project only | |
| `scripts/check-flows.mjs` | End-to-end check of the main flows | Node |

## Run it on your Mac

You need Node.js 20+ and Docker Desktop (open it first).

```bash
cd clinic
./start-clinic.sh
```

That one command installs packages the first time, starts MySQL, loads a sample clinic, and starts the API, the web app and the phone app. It also points the phone app at your Mac's current Wi-Fi address each time, so you never edit `mobile/.env` by hand. Scan the QR code it shows with Expo Go (your phone must be on the same Wi-Fi). It opens:

- Web app: http://localhost:3000
- API: http://localhost:4000/api (try http://localhost:4000/api/health)

Sample sign-ins (phone / password):

| Who | Phone | Password |
| --- | --- | --- |
| Owner | 03000000001 | owner123 |
| Front desk | 03000000002 | desk123 |
| Dr Ayesha Khan | 03000000011 | doctor123 |
| Dr Bilal Ahmed | 03000000012 | doctor123 |
| Dr Sana Malik | 03000000013 | doctor123 |
| Patient (Ahmed Raza) | 03111111111 | patient123 |

`./start-clinic.sh --seed` wipes the clinic database and loads the sample again. `./start-clinic.sh --no-mobile` starts only the API and web app. Ctrl+C stops everything.

### Running the parts yourself

```bash
docker compose up -d                       # MySQL on port 3307
cd backend && cp .env.example .env && npm install
npm run seed                               # sample clinic (wipes the clinic tables)
npm run start:dev                          # API on :4000
cd ../web && cp .env.example .env.local && npm install && npm run dev    # web on :3000
cd ../mobile && cp .env.example .env && npm install && npx expo start    # mobile
```

### Mobile app on your phone

`./start-clinic.sh` does this for you. If you start the phone app by hand instead: install Expo Go, run `npx expo start -c` in `mobile/` and scan the QR code. On a phone, `localhost` means the phone itself, so in `mobile/.env` set `EXPO_PUBLIC_API_URL` to your Mac's Wi-Fi address, for example `http://192.168.1.20:4000/api` (find it with `ipconfig getifaddr en0`). The phone and Mac must be on the same Wi-Fi. After you change `mobile/.env`, restart with `npx expo start -c` so the app picks up the new address. The sign-in screen shows the server address it's using, and if the phone can't reach it, the error says so, so you can tell a connection problem from a wrong password. If the Mac asks whether to allow incoming connections for node, choose Allow.

## How it works

The flow, screen by screen:

1. **Doctor sets hours.** Working days, one or more sessions per day (e.g. 9–1 and 5–8), and the length of a visit. Slots are made from these hours, so nothing can be booked outside them. Changing hours keeps existing bookings and lists any that now fall outside, so the front desk can call those patients.
2. **Patient signs in** with their phone number and a password. If the front desk added them before as a walk-in, signing up with the same number keeps their history.
3. **Patient picks a doctor**, then **a day** (each day shows how many slots are free), then **a free slot**. Taken slots never show.
4. **Confirmation** shows straight away and a confirmation message is sent.
5. **Reminders** go out 24 hours and 1 hour before. A visit booked less than a day ahead skips the 24-hour one, and one booked less than an hour ahead skips both.
6. **Cancel or change time** from the app, no phone call.
7. **Waitlist.** When a day is full, the patient joins the waitlist. When any visit that day is cancelled or moved, the slot goes to the first person waiting and is held for them for 30 minutes. Nobody else can book it while it's held. If they decline or don't answer, it moves to the next person.
8. **Front desk, today:** every visit of the day with check in, seen, no-show and cancel.
9. **Front desk, add booking:** walk-ins and phone bookings, searching existing patients by phone or adding a new one.
10. **Front desk, waitlist:** who's waiting for each doctor and day, offer a particular free slot to someone, or remove them.
11. **Doctor's day:** their own list only, and their working hours.
12. **Owner's report:** booked, free, cancelled, seen, no-shows, walk-ins and waitlist fills per doctor for any day, plus the free times left.
13. **Morning message** to the owner at 8:00 AM with today's plan and yesterday's result. The owner can also send it now from the report page.

### Rules worth knowing

- **No double booking, enforced by MySQL.** `appointments` has a unique index on `(doctorId, startAt, slotLock)`. `slotLock` is 1 while a visit holds the slot and NULL once cancelled. MySQL allows many NULLs, so cancelled rows never block a slot, but two live bookings for the same doctor and time can't both be saved, even if they arrive at the same moment. `scripts/check-flows.mjs` fires 5 bookings at one slot at once and checks that exactly one wins.
- A patient booking in the app can hold one visit per doctor per day. The front desk can book more.
- Times are stored as clinic-local wall-clock times (`CLINIC_TIMEZONE`, default Asia/Karachi).
- A walk-in or phone booking needs only a name and phone. That patient can sign up later with the same number.

### Messages (SMS / WhatsApp)

Every message (confirmation, reminders, cancellation, waitlist offer, morning report) goes through one provider and is saved in the `notifications` table, so patients also see them under Messages in the app. The provider today is `console`, which prints messages in the API log. To send real SMS or WhatsApp, add a class that implements `NotificationProvider` in `backend/src/notifications/` and pick it with `NOTIFY_PROVIDER` in `backend/.env`.

### Settings (`backend/.env`)

| Setting | Default | What it does |
| --- | --- | --- |
| `CLINIC_TIMEZONE` | Asia/Karachi | Clinic time zone |
| `WAITLIST_HOLD_MINUTES` | 30 | How long a freed slot is held for a waitlisted patient |
| `REPORT_TIME` | 08:00 | When the owner's morning message goes out |
| `NOTIFY_PROVIDER` | console | Where messages go |
| `DB_SYNC` | true | Creates tables from the code. Switch to migrations before going live |
| `JWT_SECRET` | | Set a long random value before going live |

## Checks

```bash
cd backend && npm test          # unit tests for the time rules
npm run seed                    # fresh sample data, then with the API running:
node ../scripts/check-flows.mjs # 36 end-to-end checks
```

The flow checks cover sign-in, booking, double booking (including 5 at once), booking outside hours, moving a visit, cancel to waitlist offer, the held slot, accept, decline moving the offer on, walk-ins and sign-up afterwards, the doctor's own list and hours, roles, and the daily and morning reports.

## API overview

All routes start with `/api`. Sign in returns a token; send it as `Authorization: Bearer <token>`.

| Route | Who |
| --- | --- |
| `POST /auth/register`, `POST /auth/login`, `GET /auth/me` | anyone |
| `GET /doctors`, `GET /doctors/:id/slots?date=`, `GET /doctors/:id/availability` | anyone |
| `PUT /doctors/:id/hours` | the doctor, front desk, owner |
| `POST /appointments`, `GET /appointments/mine` | patient |
| `POST /appointments/desk`, `GET /patients/search?q=` | front desk, owner |
| `GET /appointments/day?date=&doctorId=` | front desk, owner, doctor (own) |
| `PATCH /appointments/:id/cancel`, `PATCH /appointments/:id/reschedule` | patient (own), front desk, owner |
| `PATCH /appointments/:id/status` | front desk, owner, doctor (own) |
| `POST /waitlist`, `GET /waitlist/mine`, `POST /waitlist/:id/accept`, `POST /waitlist/:id/decline`, `DELETE /waitlist/:id` | patient (own) and staff |
| `GET /waitlist?date=`, `POST /waitlist/desk`, `POST /waitlist/:id/offer` | front desk, owner |
| `GET /reports/daily?date=`, `GET /reports/morning` | owner (daily also front desk) |
| `GET/POST /staff`, `PATCH /staff/:id/active`, `PATCH /staff/doctors/:id` | owner |
| `POST /jobs/run`, `POST /jobs/morning-report` | owner |

## Before going live

- Real SMS or WhatsApp provider for messages.
- Database migrations in place of `DB_SYNC=true`, and backups.
- A strong `JWT_SECRET`, HTTPS, and rate limits on sign-in.
- Password reset (for example by SMS code) and doctor leave days or holidays.
- Push notifications in the mobile app, and store builds with EAS.
