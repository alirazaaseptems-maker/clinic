# Clinic API

NestJS + TypeORM + MySQL. See the main README one folder up for how to run everything.

```bash
cp .env.example .env
npm install
npm run seed        # sample clinic (wipes the clinic tables)
npm run start:dev   # http://localhost:4000/api
npm test
```

Code map:

- `src/entities/` tables: users, doctors, working_hours, appointments, waitlist_entries, notifications
- `src/doctors/schedule.service.ts` turns working hours into slots and works out which are free
- `src/appointments/` booking, cancel, move, check-in, the front desk's walk-ins
- `src/waitlist/` offers freed slots to the next waiting patient and holds them
- `src/jobs/` the minute-by-minute job: reminders, offer expiry, morning report
- `src/reports/` the daily report and the morning message
- `src/notifications/` where messages go (console now, SMS or WhatsApp later)
- `src/seed.ts` the sample clinic
