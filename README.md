# Clinic appointment system

A plain booking and queue system for a clinic, with no AI. Patients book a time, get a token number and follow the queue from their phone. The front desk checks people in and takes the fee, the doctor calls the next patient and writes the visit note, and the owner sees how the week is going.

## Who sees what

| | Patient | Front desk | Doctor | Owner |
| --- | --- | --- | --- | --- |
| Book, move, cancel | Own and family | Everyone | | Everyone |
| Live queue | Own place in it | All doctors | Own patients | All doctors |
| Check in, take fees | | Yes | | Yes |
| Call next patient | | Yes | Yes | Yes |
| Doctor's advice | Own and family | | Yes | |
| Doctor's private findings | | | Only for patients they see | |
| Hours, days off, running late | | All doctors | Own | All doctors |
| Patient history with notes | | | Patients they treat | |
| Numbers for 7 days, 30 days, 12 months | | | Own | 7 and 30 days, whole clinic |
| Team accounts | | | | Yes |

The waiting-room screen (`/display`) is public and shows token numbers only, never names.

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

`./start-clinic.sh --seed` wipes the clinic database and loads the sample again, with a queue already moving today. `./start-clinic.sh --no-mobile` starts only the API and web app. Ctrl+C stops everything.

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

## How a visit works

1. **Doctor's hours** make the slots: one or more sessions a day, and the length of a visit. Days off remove them.
2. **Booking.** The patient picks who it's for, a doctor, a day and a free time, and gets a token number. The front desk can do the same for walk-ins and callers. If a day is full, they join the waitlist.
3. **Reminders** go out 24 hours and 1 hour before.
4. **Check-in.** The front desk taps Check in when the patient arrives. The patient's phone now shows how many people are ahead and roughly when they'll go in.
5. **Call next.** The doctor finishes one visit and calls the next. That token lights up on the patient's phone and the waiting-room screen. People who have checked in go in order of their booked time.
6. **Visit note.** Findings stay with the doctors. Advice and the follow-up date go to the patient's app.
7. **Fee.** The front desk records cash, card or mobile wallet.
8. **Cancelled time?** It's offered to the first person on the waitlist and held for them for 30 minutes.
9. **Morning message** to the owner at 8:00 AM with today's plan and yesterday's result.

### Rules worth knowing

- **No double booking, enforced by MySQL.** `appointments` has a unique index on `(doctorId, startAt, slotLock)`. `slotLock` is 1 while a visit holds the slot and NULL once cancelled. MySQL allows many NULLs, so cancelled rows never block a slot, but two live bookings for the same doctor and time can't both be saved, even if they arrive at the same moment. `scripts/check-flows.mjs` fires 5 bookings at one slot at once and checks that exactly one wins.
- A patient booking in the app can hold one visit per doctor per day. The front desk can book more.
- Times are stored as clinic-local wall-clock times (`CLINIC_TIMEZONE`, default Asia/Karachi).
- A walk-in or phone booking needs only a name and phone. That patient can sign up later with the same number.

- **Token numbers** follow the slot's place in the day. If the hours change, later days are renumbered and today keeps its numbers.
- **Family.** One phone number can book for up to 12 other people. The one-visit-per-doctor-per-day limit is per person.
- **No slot left?** The front desk can add someone after the last patient of the day.

### Home page

`http://localhost:3000` is the public home page, in English and Urdu, with the doctors and their queues live. **Book** asks people to sign in and then takes them to the doctor they picked. To show the clinic's phone, address and hours at the bottom, fill in the last three lines of `web/.env.example` in your own `web/.env.local`. The screen pictures are in `web/src/assets/home`, taken with the sample data.

### The product page on Vercel

Besides the clinic's own home page there is a page that presents the system to clinics, under the product name Baari ("your turn" in Urdu). It needs no API or database. In Vercel, import this repository and set:

| Setting | Value |
|---|---|
| Root Directory | `web` |
| `NEXT_PUBLIC_LANDING_ONLY` | `true` |
| `NEXT_PUBLIC_CONTACT_WHATSAPP` | the WhatsApp number for "Ask for a demo", or leave it out |
| `NEXT_PUBLIC_PRODUCT_NAME` | another name, if you change it |

Every other address leads back to that page. The code is `web/src/components/ProductPage.tsx`. To look at it on your computer: `cd web && NEXT_PUBLIC_LANDING_ONLY=true npx next dev -p 3005`.

### Interface parts

Dropdowns, dates, times and pop-ups are our own, so they look the same in every browser: `Select`, `TimeSelect`, `DateField`, `Pop` and `Dialog` in `web/src/components`, and `Sheet`, `Select` and `ConfirmSheet` in `mobile/src/components/ui.tsx`. Use these rather than the browser's `<select>` or `<input type="date">`.

### English and Urdu

Everything a patient sees is in both languages: the web pages, the phone app, messages and errors. They switch with the button on the sign-in page or under Account. Staff screens are in English.

- The words are in `web/src/lib/ur.ts`. `mobile/src/ur.ts` is a copy, so change both. A sentence without a translation is a type error.
- Messages are in `backend/src/notifications/messages.ts`, errors in `backend/src/common/urdu-errors.filter.ts`.
- Digits stay 0-9 in Urdu, so a token on the phone looks the same as on the waiting-room screen.

### Accounts

- A phone number that the front desk added first can only be claimed with a 6-digit code, so nobody can open someone else's record by knowing their number.
- Forgot password sends the same kind of code. **Until real SMS is connected, codes only appear in `.logs/api.log`.** The front desk can also show a patient a code from Patients, Help them sign in.
- Changing a password, or switching an account off, signs out every other session at once. After 8 wrong passwords, a number has to wait 15 minutes.
- `start-clinic.sh` gives each computer its own `JWT_SECRET`. In production the API refuses to start with the sample one.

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

**Design.** `npx impeccable detect web/src` checks the interface code against [Impeccable](https://github.com/pbakaus/impeccable)'s design rules. With the app running, `npx impeccable detect http://localhost:3000/login` checks a real page.

**Behaviour.**

```bash
cd backend && npm test          # unit tests for the time rules
npm run seed                    # fresh sample data, then with the API running:
node ../scripts/check-flows.mjs # 89 end-to-end checks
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
