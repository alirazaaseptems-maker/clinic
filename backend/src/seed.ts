/**
 * Fills the database with a sample clinic so every screen has something to show.
 * WARNING: this wipes all clinic tables first. Run it only on a development database.
 *
 *   npm run seed
 */
import 'reflect-metadata';
import bcrypt from 'bcryptjs';
import { existsSync } from 'node:fs';
import { DataSource } from 'typeorm';
import { addDays, addMinutes, nowLocal, todayLocal, weekday } from './common/time.js';
import { databaseOptions } from './database.js';
import { Appointment, Doctor, User, WaitlistEntry, WorkingHours } from './entities/index.js';

if (existsSync('.env')) process.loadEnvFile('.env');

type Session = [number, string, string];

const ds = new DataSource({ ...databaseOptions(), synchronize: false });

async function main() {
  await ds.initialize();
  await ds.synchronize(true); // drop and recreate every table

  const hash = (p: string) => bcrypt.hash(p, 10);
  const users = ds.getRepository(User);
  const doctors = ds.getRepository(Doctor);
  const hoursRepo = ds.getRepository(WorkingHours);
  const appts = ds.getRepository(Appointment);
  const waitlist = ds.getRepository(WaitlistEntry);

  const owner = await users.save(users.create({ name: 'Clinic Owner', phone: '03000000001', role: 'owner', passwordHash: await hash('owner123') }));
  await users.save(users.create({ name: 'Front Desk', phone: '03000000002', role: 'reception', passwordHash: await hash('desk123') }));

  const docSpecs = [
    { name: 'Ayesha Khan', phone: '03000000011', specialty: 'General Physician', slotMinutes: 20, room: 'Room 1', feePkr: 2000,
      // Mon–Thu and Sat, morning and evening sessions. Friday and Sunday off.
      sessions: [1, 2, 3, 4, 6].flatMap((d): Session[] => [[d, '09:00', '13:00'], [d, '17:00', '20:00']]) },
    { name: 'Bilal Ahmed', phone: '03000000012', specialty: 'Child Specialist', slotMinutes: 15, room: 'Room 2', feePkr: 2500,
      sessions: [1, 2, 3, 4, 6].map((d): Session => [d, '10:00', '14:00']) },
    { name: 'Sana Malik', phone: '03000000013', specialty: 'Skin Specialist', slotMinutes: 30, room: 'Room 3', feePkr: 3000,
      sessions: [2, 4, 6].map((d): Session => [d, '16:00', '20:00']) },
  ];

  const docs: Doctor[] = [];
  for (const s of docSpecs) {
    const u = await users.save(users.create({ name: s.name, phone: s.phone, role: 'doctor', passwordHash: await hash('doctor123') }));
    const d = await doctors.save(doctors.create({ userId: u.id, specialty: s.specialty, slotMinutes: s.slotMinutes, room: s.room, feePkr: s.feePkr }));
    await hoursRepo.insert(s.sessions.map(([weekday, startTime, endTime]) => ({ doctorId: d.id, weekday, startTime: `${startTime}:00`, endTime: `${endTime}:00` })));
    docs.push(d);
  }

  const patientSpecs = [
    ['Ahmed Raza', '03111111111', 'patient123'],
    ['Fatima Noor', '03111111112', 'patient123'],
    ['Usman Tariq', '03111111113', 'patient123'],
    ['Hina Javed', '03111111114', 'patient123'],
    ['Zain Ali', '03111111115', null],
    ['Maryam Siddiqui', '03111111116', null],
    ['Kashif Mehmood', '03111111117', null],
    ['Rabia Akhtar', '03111111118', null],
    ['Saad Hussain', '03111111119', null],
  ] as const;
  const patients: User[] = [];
  for (const [name, phone, pw] of patientSpecs) {
    patients.push(await users.save(users.create({ name, phone, role: 'patient', passwordHash: pw ? await hash(pw) : null })));
  }

  const now = nowLocal();
  const nextWorkingDay = (days: number[], from = 1) => {
    for (let i = from; i < from + 14; i++) {
      const d = addDays(todayLocal(), i);
      if (days.includes(weekday(d))) return d;
    }
    return addDays(todayLocal(), from);
  };
  const book = async (doctor: Doctor, date: string, time: string, patient: User, source: Appointment['source'], status: Appointment['status'] = 'booked') => {
    const startAt = `${date} ${time}:00`;
    await appts.save(appts.create({
      doctorId: doctor.id, patientId: patient.id, startAt, endAt: addMinutes(startAt, doctor.slotMinutes),
      status, slotLock: status === 'cancelled' ? null : 1, source, bookedById: patient.id,
      bookedAtLocal: addMinutes(now, -3 * 24 * 60), cancelledAt: status === 'cancelled' ? now : null,
      cancelledBy: status === 'cancelled' ? 'patient' : null,
    }));
  };

  // Today: a mix for the front desk and doctor screens (only if the doctor works today).
  const today = todayLocal();
  const [ayesha, bilal, sana] = docs;
  if ([1, 2, 3, 4, 6].includes(weekday(today))) {
    await book(ayesha, today, '09:00', patients[0], 'app', 'completed');
    await book(ayesha, today, '09:20', patients[4], 'walk_in', 'completed');
    await book(ayesha, today, '09:40', patients[5], 'phone', 'no_show');
    await book(ayesha, today, '10:00', patients[1], 'app', 'cancelled');
    await book(ayesha, today, '17:00', patients[2], 'app');
    await book(ayesha, today, '17:20', patients[6], 'phone');
    await book(bilal, today, '10:00', patients[3], 'app', 'completed');
    await book(bilal, today, '13:30', patients[7], 'walk_in');
  }

  // Dr Ayesha's next working day: a few bookings.
  const dA = nextWorkingDay([1, 2, 3, 4, 6]);
  await book(ayesha, dA, '09:00', patients[1], 'app');
  await book(ayesha, dA, '09:20', patients[2], 'phone');
  await book(ayesha, dA, '10:40', patients[3], 'app');
  await book(ayesha, dA, '18:00', patients[8], 'walk_in');

  // Dr Sana's next working day is fully booked, with one patient on the waitlist:
  // cancel any of these to watch the slot go to Ahmed Raza.
  const dS = nextWorkingDay([2, 4, 6]);
  const sanaTimes = ['16:00', '16:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30'];
  for (let i = 0; i < sanaTimes.length; i++) {
    await book(sana, dS, sanaTimes[i], patients[1 + (i % 8)], i % 3 === 0 ? 'phone' : 'app');
  }
  await waitlist.save(waitlist.create({ doctorId: sana.id, patientId: patients[0].id, date: dS, status: 'waiting', joinedAtLocal: now, note: 'Any time after 5 PM' }));

  console.log('Seeded sample clinic.');
  console.log('  Owner      03000000001 / owner123');
  console.log('  Front desk 03000000002 / desk123');
  console.log('  Doctors    03000000011, 03000000012, 03000000013 / doctor123');
  console.log('  Patient    03111111111 / patient123 (Ahmed Raza, on Dr Sana\'s waitlist for ' + dS + ')');
  console.log(`  Owner account id ${owner.id}`);
  await ds.destroy();
}

main().catch(async (e) => {
  console.error(e);
  if (ds.isInitialized) await ds.destroy();
  process.exit(1);
});
