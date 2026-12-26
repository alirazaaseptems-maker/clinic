/**
 * Fills the database with a sample clinic so every screen has something to show.
 * WARNING: this wipes all clinic tables first. Run it only on a development database.
 *
 *   npm run seed
 */
import 'reflect-metadata';
import bcrypt from 'bcryptjs';
import { existsSync } from 'node:fs';
import { DataSource, Like } from 'typeorm';
import { addDays, addMinutes, nowLocal, todayLocal, weekday } from './common/time.js';
import { databaseOptions } from './database.js';
import { Appointment, Doctor, FamilyMember, User, VisitNote, WaitlistEntry, WorkingHours } from './entities/index.js';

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
      // Every day, morning and evening sessions, so there is always a live queue to look at.
      sessions: [0, 1, 2, 3, 4, 5, 6].flatMap((d): Session[] => [[d, '09:00', '13:00'], [d, '17:00', '20:00']]) },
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
    ['Ahmed Raza', '03111111111', 'patient123', 1988, 'male'],
    ['Fatima Noor', '03111111112', 'patient123', 1994, 'female'],
    ['Usman Tariq', '03111111113', 'patient123', 1979, 'male'],
    ['Hina Javed', '03111111114', 'patient123', 1991, 'female'],
    ['Zain Ali', '03111111115', null, 2001, 'male'],
    ['Maryam Siddiqui', '03111111116', null, 1967, 'female'],
    ['Kashif Mehmood', '03111111117', null, 1972, 'male'],
    ['Rabia Akhtar', '03111111118', null, 1985, 'female'],
    ['Saad Hussain', '03111111119', null, 1998, 'male'],
  ] as const;
  const patients: User[] = [];
  for (const [name, phone, pw, birthYear, gender] of patientSpecs) {
    patients.push(await users.save(users.create({ name, phone, role: 'patient', birthYear, gender, passwordHash: pw ? await hash(pw) : null })));
  }
  const family = ds.getRepository(FamilyMember);
  const zoya = await family.save(family.create({ userId: patients[0].id, name: 'Zoya Raza', relation: 'Daughter', birthYear: 2019, gender: 'female' }));
  await family.save(family.create({ userId: patients[0].id, name: 'Nasreen Bibi', relation: 'Mother', birthYear: 1958, gender: 'female' }));

  const now = nowLocal();
  const nextWorkingDay = (days: number[], from = 1) => {
    for (let i = from; i < from + 14; i++) {
      const d = addDays(todayLocal(), i);
      if (days.includes(weekday(d))) return d;
    }
    return addDays(todayLocal(), from);
  };
  // Token numbers follow the slot's place in the day, as they do in the app.
  const tokenFor = (i: number, time: string) => {
    const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
    const { slotMinutes, sessions } = docSpecs[i];
    let n = 0;
    for (const [, from, to] of sessions.filter((x) => x[0] === sessions[0][0])) {
      if (mins(time) >= mins(from) && mins(time) < mins(to)) return n + (mins(time) - mins(from)) / slotMinutes + 1;
      n += (mins(to) - mins(from)) / slotMinutes;
    }
    return null;
  };
  const book = async (doctor: Doctor, date: string, time: string, patient: User, source: Appointment['source'], status: Appointment['status'] = 'booked', more: Partial<Appointment> = {}) => {
    const startAt = `${date} ${time}:00`;
    const seen = status === 'completed';
    return appts.save(appts.create({
      doctorId: doctor.id, patientId: patient.id, startAt, endAt: addMinutes(startAt, doctor.slotMinutes),
      status, slotLock: status === 'cancelled' ? null : 1, source, bookedById: patient.id,
      tokenNo: tokenFor(docs.indexOf(doctor), time),
      bookedAtLocal: addMinutes(startAt, -3 * 24 * 60), cancelledAt: status === 'cancelled' ? now : null,
      cancelledBy: status === 'cancelled' ? 'patient' : null,
      ...(seen ? { checkedInAt: addMinutes(startAt, -8), startedAt: addMinutes(startAt, 6), completedAt: addMinutes(startAt, 18), paidPkr: doctor.feePkr, payMethod: 'cash' as const, paidAt: addMinutes(startAt, 19) } : {}),
      ...more,
    }));
  };
  const notes = ds.getRepository(VisitNote);

  const today = todayLocal();
  const [ayesha, bilal, sana] = docs;

  // People who only appear in the past week, so the same few faces don't come in every day.
  const others: User[] = [];
  const names: [string, 'male' | 'female'][] = [['Bushra Iqbal', 'female'], ['Imran Sheikh', 'male'], ['Sadia Yousaf', 'female'], ['Tahir Abbas', 'male'], ['Nida Farooq', 'female'], ['Waqas Butt', 'male'], ['Shazia Parveen', 'female'], ['Hamid Latif', 'male'], ['Amna Rashid', 'female'], ['Junaid Khalid', 'male'], ['Farah Naz', 'female'], ['Adeel Mirza', 'male'], ['Kiran Shah', 'female'], ['Naveed Akram', 'male'], ['Saima Bashir', 'female'], ['Faisal Qureshi', 'male'], ['Rukhsana Begum', 'female'], ['Bilal Aslam', 'male'], ['Mehwish Anwar', 'female'], ['Shahid Nawaz', 'male']];
  for (const [i, [name, gender]] of names.entries()) {
    others.push(await users.save(users.create({ name, gender, phone: `033311111${String(i).padStart(2, '0')}`, role: 'patient', birthYear: 1950 + ((i * 17) % 55), passwordHash: null })));
  }
  const complaints = ['Fever', 'Cough', 'Stomach pain', 'Diabetes check', 'Headache', 'Knee pain'];
  let person = 0;

  // A year of earlier visits for Dr Ayesha and Dr Bilal, growing slowly, so 30-day and 12-month numbers mean something.
  const first = ['Aisha', 'Ali', 'Asma', 'Danish', 'Ghazala', 'Haris', 'Iqra', 'Kamran', 'Lubna', 'Mudassar', 'Noreen', 'Omar', 'Parveen', 'Rashid', 'Samina', 'Talha', 'Uzma', 'Yasir', 'Zahida', 'Zubair'];
  const last = ['Ahmad', 'Chaudhry', 'Dar', 'Gill', 'Hashmi', 'Janjua', 'Malik'];
  const regulars = first.flatMap((f, i) => last.map((l, j) => ({ name: `${f} ${l}`, gender: (i % 2 ? 'male' : 'female') as 'male' | 'female', phone: `0345${String(1000000 + i * 7919 + j * 104729).slice(0, 7)}`, birthYear: 1945 + ((i * 11 + j * 29) % 74), role: 'patient' as const, passwordHash: null })));
  await users.insert(regulars);
  const regularUsers = await users.find({ where: { phone: Like('0345%') }, order: { id: 'ASC' } });
  const regularIds = regularUsers.map((u) => u.id);
  const history: Partial<Appointment>[] = [];
  const times = ['09:00', '09:20', '09:40', '10:20', '10:40', '11:00', '17:00', '17:20', '17:40', '18:00'];
  for (let back = 380; back >= 7; back--) {
    const d = addDays(today, -back);
    const busy = Math.round((380 - back) / 120);
    const add = (doctor: Doctor, time: string, i: number) => {
      // Newer patients join as the year goes on.
      const known = Math.min(regularIds.length, 40 + Math.floor((380 - back) / 3.4));
      const startAt = `${d} ${time}:00`;
      const missed = (back * 7 + i * 3) % 13 === 0;
      const wait = 5 + ((back + i * 7) % 24);
      const length = doctor.slotMinutes - 6 + ((back * 3 + i) % 11);
      history.push({
        doctorId: doctor.id, patientId: regularIds[(back * 31 + i * 17) % known], startAt, endAt: addMinutes(startAt, doctor.slotMinutes),
        status: missed ? 'no_show' : 'completed', slotLock: 1, source: i % 3 === 0 ? 'walk_in' : 'app', tokenNo: tokenFor(docs.indexOf(doctor), time),
        reason: complaints[(back * 5 + i * i) % complaints.length], bookedAtLocal: addMinutes(startAt, -2880),
        ...(missed ? {} : { checkedInAt: addMinutes(startAt, -3), startedAt: addMinutes(startAt, wait - 3), completedAt: addMinutes(startAt, wait - 3 + length), paidPkr: doctor.feePkr, payMethod: 'cash' as const, paidAt: startAt }),
      });
    };
    const n = 3 + busy + ((back * 5) % 3) - (weekday(d) === 0 ? 2 : 0);
    for (let i = 0; i < Math.min(n, times.length); i++) add(ayesha, times[i], i);
    if ([1, 2, 3, 4, 6].includes(weekday(d))) for (let i = 0; i < 2 + busy; i++) add(bilal, ['10:00', '10:15', '10:30', '11:15', '11:30', '11:45'][i], i);
  }
  for (let i = 0; i < history.length; i += 400) await appts.insert(history.slice(i, i + 400));

  // The week so far, so the owner's page and patient histories have something in them.
  const ayeshaTimes = ['09:00', '09:20', '09:40', '10:00', '10:40', '11:20', '17:00', '17:40'];
  for (let back = 6; back >= 1; back--) {
    const d = addDays(today, -back);
    for (let i = 0; i < 4 + ((back * 3) % 5); i++) {
      const who = person++ % 3 === 0 ? others[person % others.length] : regularUsers[(person * 13) % regularUsers.length];
      const wait = 6 + ((i * 5 + back * 3) % 22);
      const start = `${d} ${ayeshaTimes[i]}:00`;
      await book(ayesha, d, ayeshaTimes[i], who, i % 3 === 1 ? 'walk_in' : 'app', (i + back) % 7 === 3 ? 'no_show' : 'completed',
        (i + back) % 7 === 3 ? {} : { reason: complaints[(i + back) % 6], checkedInAt: addMinutes(start, -4), startedAt: addMinutes(start, wait - 4), completedAt: addMinutes(start, wait + 7 + ((i * 3) % 9)), payMethod: i % 4 === 2 ? 'mobile' : 'cash' });
    }
    if ([1, 2, 3, 4, 6].includes(weekday(d))) {
      await book(bilal, d, '10:00', others[person++ % others.length], 'app', 'completed');
      if (back % 2) await book(bilal, d, '10:30', others[person++ % others.length], 'phone', 'completed');
    }
  }

  // Ahmed's earlier visits, with the doctor's notes.
  const older = await book(ayesha, addDays(today, -75), '10:00', patients[0], 'app', 'completed', { reason: 'Headaches' });
  await notes.save(notes.create({ appointmentId: older.id, findings: 'BP 142/90. No red flags. Recheck in 10 weeks.', advice: 'Less salt, walk 30 minutes a day. Write down your blood pressure once a week and bring the list.', followUpDate: today }));
  const zoyaOld = await book(bilal, addDays(today, -40), '11:00', patients[0], 'app', 'completed', { familyMemberId: zoya.id, reason: 'Fever' });
  await notes.save(notes.create({ appointmentId: zoyaOld.id, findings: 'Viral fever, throat mildly red. Chest clear.', advice: 'Plenty of fluids and rest. Come back if the fever lasts more than 3 days.', followUpDate: null }));

  const kashifOld = await book(ayesha, addDays(today, -30), '11:20', patients[6], 'phone', 'completed', { reason: 'Back pain' });
  await notes.save(notes.create({ appointmentId: kashifOld.id, findings: 'Lower back strain after lifting. No numbness, reflexes normal.', advice: 'No heavy lifting for 2 weeks. Warm compress twice a day. Come back if there is numbness in the legs.', followUpDate: addDays(today, -1) }));

  // Today: a queue that is already moving. Ahmed is checked in with people ahead of him.
  const ago = (m: number) => addMinutes(now, -m);
  const seenToday = await book(ayesha, today, '09:00', patients[4], 'walk_in', 'completed');
  await notes.save(notes.create({ appointmentId: seenToday.id, findings: 'Seasonal flu.', advice: 'Rest and fluids for 3 days.', followUpDate: null }));
  await book(ayesha, today, '09:20', patients[7], 'app', 'completed', { payMethod: 'card' });
  await book(ayesha, today, '09:40', patients[5], 'phone', 'no_show');
  await book(ayesha, today, '10:00', patients[1], 'app', 'cancelled');
  await book(ayesha, today, '10:20', patients[6], 'phone', 'with_doctor', { checkedInAt: ago(24), startedAt: ago(5), reason: 'Back pain' });
  await book(ayesha, today, '10:40', patients[3], 'app', 'checked_in', { checkedInAt: ago(15), reason: 'Sore throat' });
  await book(ayesha, today, '11:00', patients[0], 'app', 'checked_in', { checkedInAt: ago(9), reason: 'Blood pressure follow-up' });
  await book(ayesha, today, '19:00', patients[2], 'app');
  await book(ayesha, today, '19:40', patients[8], 'phone');
  if ([1, 2, 3, 4, 6].includes(weekday(today))) {
    await book(bilal, today, '10:00', patients[3], 'app', 'completed');
    await book(bilal, today, '13:30', patients[7], 'walk_in');
  }

  // Dr Ayesha's next working day: a few bookings.
  const dA = nextWorkingDay([0, 1, 2, 3, 4, 5, 6]);
  await book(ayesha, dA, '09:00', patients[1], 'app');
  await book(ayesha, dA, '09:20', patients[2], 'phone');
  await book(ayesha, dA, '10:40', patients[3], 'app');
  await book(ayesha, dA, '18:00', patients[8], 'walk_in');

  // Ahmed's daughter sees the child specialist soon.
  await book(bilal, nextWorkingDay([1, 2, 3, 4, 6], 3), '10:30', patients[0], 'app', 'booked', { familyMemberId: zoya.id, reason: 'Check-up' });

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
