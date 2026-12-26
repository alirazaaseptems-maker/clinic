// Runs the main clinic flows against a freshly seeded API and stops at the first failure.
// Usage: (cd backend && npm run seed) then, with the API running:
//   node scripts/check-flows.mjs [http://localhost:4000/api]
const API = process.argv[2] || process.env.API_URL || 'http://localhost:4000/api';
let passed = 0;

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}
function ok(cond, label, extra) {
  if (!cond) {
    console.error(`FAIL  ${label}`, extra !== undefined ? JSON.stringify(extra, null, 2) : '');
    process.exit(1);
  }
  passed++;
  console.log(`ok    ${label}`);
}
const login = async (phone, password) => (await call('POST', '/auth/login', { body: { phone, password } })).data.token;
function nextDate(weekdays, fromDays = 1) {
  const now = new Date(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date()) + 'T00:00:00Z');
  for (let i = fromDays; i < fromDays + 14; i++) {
    const d = new Date(now.getTime() + i * 86400000);
    if (weekdays.includes(d.getUTCDay())) return d.toISOString().slice(0, 10);
  }
}

const health = await call('GET', '/health');
ok(health.status === 200, 'API is up');

const ahmed = await login('03111111111', 'patient123');
const fatima = await login('03111111112', 'patient123');
const usman = await login('03111111113', 'patient123');
const desk = await login('03000000002', 'desk123');
const owner = await login('03000000001', 'owner123');
const drAyesha = await login('03000000011', 'doctor123');
ok(ahmed && fatima && usman && desk && owner && drAyesha, 'everyone can sign in');

const bad = await call('POST', '/auth/login', { body: { phone: '03111111111', password: 'wrong' } });
ok(bad.status === 401, 'wrong password is refused');

const doctors = (await call('GET', '/doctors')).data;
ok(doctors.length === 3, 'patient sees 3 doctors');
const [ayesha, , sana] = doctors;

// 1. Book a free slot
const dayA = nextDate([1, 2, 3, 4, 6], 2);
const slots = (await call('GET', `/doctors/${ayesha.id}/slots?date=${dayA}`)).data;
ok(slots.length > 0, `Dr Ayesha has free slots on ${dayA}`);
const pick = slots[3].startAt;
const booked = await call('POST', '/appointments', { token: ahmed, body: { doctorId: ayesha.id, startAt: pick } });
ok(booked.status === 201 && booked.data.status === 'booked', `Ahmed books ${pick}`, booked.data);
const after = (await call('GET', `/doctors/${ayesha.id}/slots?date=${dayA}`)).data;
ok(!after.some((s) => s.startAt === pick), 'the booked slot no longer shows as free');

// 2. Double booking is impossible
const again = await call('POST', '/appointments', { token: fatima, body: { doctorId: ayesha.id, startAt: pick } });
ok(again.status === 409, 'a second patient cannot take the same slot', again.data);
const race = slots[5].startAt;
const raced = await Promise.all(
  [ahmed, fatima, usman, desk, desk].map((t, i) =>
    i < 3
      ? call('POST', '/appointments', { token: t, body: { doctorId: ayesha.id, startAt: race } })
      : call('POST', '/appointments/desk', { token: t, body: { doctorId: ayesha.id, startAt: race, source: 'phone', phone: `0399900000${i}`, name: `Caller ${i}` } }),
  ),
);
const wins = raced.filter((r) => r.status === 201).length;
ok(wins === 1, `5 people booking ${race} at once: exactly 1 succeeds (got ${wins})`, raced.map((r) => r.status));
const outside = await call('POST', '/appointments', { token: fatima, body: { doctorId: ayesha.id, startAt: `${dayA} 14:00` } });
ok(outside.status === 400, 'booking outside working hours is refused');

// 3. Reschedule frees the old slot
const move = await call('PATCH', `/appointments/${booked.data.id}/reschedule`, { token: ahmed, body: { startAt: slots[8].startAt } });
ok(move.status === 200 && move.data.appointment.startAt === slots[8].startAt, 'Ahmed moves his visit', move.data);
const freedAgain = (await call('GET', `/doctors/${ayesha.id}/slots?date=${dayA}`)).data;
ok(freedAgain.some((s) => s.startAt === pick), 'his old slot is free again');

// 4. Cancel feeds the waitlist
const dayS = nextDate([2, 4, 6]);
const sanaFree = (await call('GET', `/doctors/${sana.id}/slots?date=${dayS}`)).data;
ok(sanaFree.length === 0, `Dr Sana is fully booked on ${dayS}`);
const wl = (await call('GET', `/waitlist?date=${dayS}`, { token: desk })).data;
ok(wl.length === 1 && wl[0].patient.name === 'Ahmed Raza', 'Ahmed is waiting for Dr Sana');
const fatimaMine = (await call('GET', '/appointments/mine', { token: fatima })).data;
const fatimaSana = fatimaMine.upcoming.find((a) => a.doctor.id === sana.id);
const cancel = await call('PATCH', `/appointments/${fatimaSana.id}/cancel`, { token: fatima });
ok(cancel.status === 200 && cancel.data.slotOfferedToWaitlist === 'Ahmed Raza', 'Fatima cancels, the slot is offered to Ahmed', cancel.data);
const held = (await call('GET', `/doctors/${sana.id}/slots?date=${dayS}`)).data;
ok(held.length === 0, 'the freed slot is held for Ahmed, others cannot see it');
const steal = await call('POST', '/appointments', { token: usman, body: { doctorId: sana.id, startAt: fatimaSana.startAt } });
ok(steal.status === 409, 'another patient cannot book the held slot');
const offer = (await call('GET', '/waitlist/mine', { token: ahmed })).data.find((e) => e.status === 'offered');
ok(offer && offer.offeredStartAt === fatimaSana.startAt, 'Ahmed sees the offer in his app');
const notes = (await call('GET', '/notifications/mine', { token: ahmed })).data;
ok(notes.some((n) => n.kind === 'waitlist_offer'), 'Ahmed got a waitlist message');
const accept = await call('POST', `/waitlist/${offer.id}/accept`, { token: ahmed });
ok(accept.status === 201 && accept.data.appointment.source === 'waitlist', 'Ahmed accepts and is booked', accept.data);

// 5. Decline moves the offer on
const join = await call('POST', '/waitlist', { token: fatima, body: { doctorId: sana.id, date: dayS } });
ok(join.status === 201, 'Fatima joins the waitlist');
const deskJoin = await call('POST', '/waitlist/desk', { token: desk, body: { doctorId: sana.id, date: dayS, phone: '03111111114' } });
ok(deskJoin.status === 201, 'front desk adds Hina to the waitlist too');
const usmanSana = (await call('GET', '/appointments/mine', { token: usman })).data.upcoming.find((a) => a.doctor.id === sana.id);
const c2 = await call('PATCH', `/appointments/${usmanSana.id}/cancel`, { token: usman });
ok(c2.data.slotOfferedToWaitlist === 'Fatima Noor', 'Usman cancels, Fatima (first in line) gets the offer');
const fOffer = (await call('GET', '/waitlist/mine', { token: fatima })).data.find((e) => e.status === 'offered');
const dec = await call('POST', `/waitlist/${fOffer.id}/decline`, { token: fatima });
ok(dec.data.status === 'declined', 'Fatima declines');
const wl2 = (await call('GET', `/waitlist?date=${dayS}`, { token: desk })).data;
ok(wl2.some((e) => e.patient.name === 'Hina Javed' && e.status === 'offered'), 'the slot moves on to Hina');

// 6. Front desk walk-in
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date());
const walkSlots = (await call('GET', `/doctors/${ayesha.id}/slots?date=${dayA}`)).data;
const walk = await call('POST', '/appointments/desk', {
  token: desk,
  body: { doctorId: ayesha.id, startAt: walkSlots[0].startAt, source: 'walk_in', phone: '03222222222', name: 'New Walk In' },
});
ok(walk.status === 201 && walk.data.source === 'walk_in', 'front desk adds a walk-in for a new patient', walk.data);
const patientBlocked = await call('POST', '/appointments/desk', { token: ahmed, body: { doctorId: ayesha.id, startAt: walkSlots[1].startAt, source: 'walk_in', phone: '03222222223', name: 'X' } });
ok(patientBlocked.status === 403, 'patients cannot use the front desk booking');
const claim = await call('POST', '/auth/register', { body: { name: 'New Walk In', phone: '03222222222', password: 'secret12' } });
ok(claim.status === 201, 'the walk-in later signs up with the same phone and keeps their visit');
const claimMine = (await call('GET', '/appointments/mine', { token: claim.data.token })).data;
ok(claimMine.upcoming.length === 1, 'their visit shows in their app');

// 7. Doctor's day and hours
const docDay = (await call('GET', `/appointments/day?date=${dayA}`, { token: drAyesha })).data;
ok(docDay.length > 0 && docDay.every((a) => a.doctor.id === ayesha.id), "Dr Ayesha sees only her own day's list");
const hoursRes = await call('PUT', `/doctors/${ayesha.id}/hours`, {
  token: drAyesha,
  body: { hours: [1, 2, 3, 4, 6].map((d) => ({ weekday: d, startTime: '09:00', endTime: '13:00' })) },
});
ok(hoursRes.status === 200 && hoursRes.data.bookingsOutsideNewHours.length >= 1, 'dropping evening hours lists evening bookings to call', hoursRes.data.bookingsOutsideNewHours);
const otherDoc = await call('PUT', `/doctors/${sana.id}/hours`, { token: drAyesha, body: { hours: [] } });
ok(otherDoc.status === 403, "a doctor cannot change another doctor's hours");

// 8. Owner report
const rep = await call('GET', `/reports/daily?date=${dayS}`, { token: owner });
const sanaRow = rep.data.doctors.find((d) => d.doctorId === sana.id);
ok(rep.status === 200 && sanaRow.totalSlots === 8 && sanaRow.cancelled === 2 && sanaRow.fromWaitlist === 1, 'daily report counts slots, cancels and waitlist fills', sanaRow);
const morning = await call('POST', '/jobs/morning-report', { token: owner });
ok(morning.data.sent === 1, 'morning report goes to the owner');
const ownerNotes = (await call('GET', '/notifications/mine', { token: owner })).data;
ok(ownerNotes[0]?.kind === 'daily_report', 'owner can read it in the app');
const deskReport = await call('POST', '/jobs/morning-report', { token: desk });
ok(deskReport.status === 403, 'front desk cannot trigger owner jobs');

console.log(`\nAll ${passed} checks passed (today is ${today}).`);
