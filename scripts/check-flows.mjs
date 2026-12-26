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
const signUp = { name: 'New Walk In', phone: '03222222222', password: 'secret12' };
const noCode = await call('POST', '/auth/register', { body: signUp });
ok(noCode.status === 409 && noCode.data.needsCode === true, 'nobody can claim a walk-in record without the code');
const deskCode = await call('POST', `/patients/${walk.data.patient.id}/sign-in-code`, { token: desk });
const wrongCode = await call('POST', '/auth/register', { body: { ...signUp, code: deskCode.data.code === '000000' ? '000001' : '000000' } });
ok(wrongCode.status === 400, 'a wrong code is refused');
const claim = await call('POST', '/auth/register', { body: { ...signUp, code: deskCode.data.code } });
ok(claim.status === 201, 'the walk-in later signs up with the same phone and keeps their visit');
const claimMine = (await call('GET', '/appointments/mine', { token: claim.data.token })).data;
ok(claimMine.upcoming.length === 1, 'their visit shows in their app');
const reuse = await call('POST', '/auth/reset', { body: { phone: '03222222222', code: deskCode.data.code, password: 'another12' } });
ok(reuse.status === 400, 'a code only works once');

// 7. Doctor's day and hours
const docDay = (await call('GET', `/appointments/day?date=${dayA}`, { token: drAyesha })).data;
ok(docDay.length > 0 && docDay.every((a) => a.doctor.id === ayesha.id), "Dr Ayesha sees only her own day's list");
const hoursRes = await call('PUT', `/doctors/${ayesha.id}/hours`, {
  token: drAyesha,
  body: { hours: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ weekday: d, startTime: '09:00', endTime: '13:00' })) },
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

// 9. Live queue
const display = (await call('GET', '/queue/display')).data;
const board = display.doctors.find((d) => d.doctorId === ayesha.id);
ok(board.nowToken && board.waiting === 2, 'the waiting-room screen shows the current token and 2 waiting', board);
ok(!JSON.stringify(display).includes('Ahmed Raza') && !JSON.stringify(display).includes('0311'), 'the waiting-room screen has no patient names or phones');
const myTurn = (await call('GET', '/queue/mine', { token: ahmed })).data.find((q) => q.appointment.doctor.id === ayesha.id);
ok(myTurn.ahead === 2 && myTurn.expectedAt, 'Ahmed sees 2 people ahead and an expected time', myTurn);
const early = await call('POST', '/queue/next', { token: drAyesha });
ok(early.status === 409, 'the doctor must finish the current visit before calling the next');
const day = async () => (await call('GET', `/appointments/day?date=${today}`, { token: drAyesha })).data;
const current = (await day()).find((a) => a.status === 'with_doctor');
const finish = await call('PUT', `/appointments/${current.id}/note`, { token: drAyesha, body: { findings: 'Muscle strain (private)', advice: 'Rest for a week', followUpDate: nextDate([0, 1, 2, 3, 4, 5, 6], 14), finish: true } });
ok(finish.status === 200 && finish.data.appointment.status === 'completed', 'the doctor writes a note and finishes the visit', finish.data);
const calls = await Promise.all([1, 2, 3].map(() => call('POST', '/queue/next', { token: drAyesha })));
ok(calls.filter((c) => c.status === 200).length === 1, '3 taps on "call next" bring in exactly one patient', calls.map((c) => c.status));
const inNow = (await day()).filter((a) => a.status === 'with_doctor');
ok(inNow.length === 1 && inNow[0].patient.name === 'Hina Javed', 'the earliest patient waiting goes first');
const hinaVisit = await call('PUT', `/appointments/${inNow[0].id}/note`, { token: drAyesha, body: { findings: 'SECRET-FINDING', advice: 'Warm water', finish: true } });
ok(hinaVisit.status === 200, 'Hina is seen');
const hina = await login('03111111114', 'patient123');
const hinaMine = (await call('GET', '/appointments/mine', { token: hina })).data;
ok(JSON.stringify(hinaMine).includes('Warm water') && !JSON.stringify(hinaMine).includes('SECRET-FINDING'), 'the patient reads the advice but never the private findings');
const deskDay = (await call('GET', `/appointments/day?date=${today}`, { token: desk })).data;
const hinaRecord = (await call('GET', `/patients/${inNow[0].patient.id}`, { token: desk })).data;
ok(!JSON.stringify([deskDay, hinaRecord]).includes('SECRET-FINDING'), "the front desk can't see doctors' notes");
ok((await call('GET', `/appointments/${inNow[0].id}/visit`, { token: desk })).status === 403, 'the front desk cannot open the medical view');
const drSana = await login('03000000013', 'doctor123');
ok((await call('GET', `/appointments/${inNow[0].id}/visit`, { token: drSana })).status === 403, "a doctor cannot open another doctor's visit");

// 10. Fees
const pay = await call('PATCH', `/appointments/${inNow[0].id}/payment`, { token: desk, body: { amount: 2000, method: 'cash' } });
ok(pay.data.paidPkr === 2000, 'front desk records the fee');
ok((await call('PATCH', `/appointments/${inNow[0].id}/payment`, { token: hina, body: { amount: 0, method: 'cash' } })).status === 403, 'patients cannot change payments');
ok((await call('PATCH', `/appointments/${inNow[0].id}/payment`, { token: desk, body: { method: 'cash' } })).status === 400, 'a payment without an amount is refused');

// 11. Family
const fam = (await call('GET', '/family', { token: ahmed })).data;
const mother = fam.find((m) => m.relation === 'Mother');
const famDay = nextDate([1, 2, 3, 4, 6], 5);
const famSlots = (await call('GET', `/doctors/${ayesha.id}/slots?date=${famDay}`)).data;
const own = await call('POST', '/appointments', { token: ahmed, body: { doctorId: ayesha.id, startAt: famSlots[0].startAt } });
const forMother = await call('POST', '/appointments', { token: ahmed, body: { doctorId: ayesha.id, startAt: famSlots[1].startAt, familyMemberId: mother.id } });
ok(own.status === 201 && forMother.status === 201 && forMother.data.patient.name === mother.name, 'Ahmed books himself and his mother on the same day', forMother.data);
ok(own.data.tokenNo === 1 && forMother.data.tokenNo === 2, 'token numbers follow the slots');
const notMine = await call('POST', '/appointments', { token: fatima, body: { doctorId: ayesha.id, startAt: famSlots[2].startAt, familyMemberId: mother.id } });
ok(notMine.status === 404, "nobody can book for someone else's family");

// 12. Walk-in when no slot is left
const extra = await call('POST', '/appointments/desk', { token: desk, body: { doctorId: ayesha.id, startAt: `${today} 09:00`, source: 'walk_in', phone: '03222222299', name: 'Late Walk In', extra: true, checkIn: true } });
const lateNight = extra.status === 400 && /no time left/.test(extra.data.message);
ok(lateNight || (extra.status === 201 && extra.data.status === 'checked_in' && extra.data.extra), 'a walk-in can be added after the last slot and is checked in', extra.data);

// 13. Running late and days off
const late = await call('PUT', `/doctors/${ayesha.id}/delay`, { token: drAyesha, body: { minutes: 30 } });
ok(late.data.delayMinutes === 30, 'the doctor says they are 30 minutes late');
ok((await call('PUT', `/doctors/${sana.id}/delay`, { token: drAyesha, body: { minutes: 30 } })).status === 403, "a doctor cannot change another doctor's day");
const dry = await call('POST', `/doctors/${ayesha.id}/time-off`, { token: desk, body: { fromDate: famDay, toDate: famDay, dryRun: true } });
ok(dry.data.affected.length === 2 && (await call('GET', `/doctors/${ayesha.id}/slots?date=${famDay}`)).data.length > 0, 'a day off first shows the 2 visits it affects, and changes nothing', dry.data);
const off = await call('POST', `/doctors/${ayesha.id}/time-off`, { token: desk, body: { fromDate: famDay, toDate: famDay, reason: 'Conference', cancelBookings: true } });
ok(off.data.cancelled === 2, 'the day off cancels those visits');
ok((await call('GET', `/doctors/${ayesha.id}/slots?date=${famDay}`)).data.length === 0, 'and nobody can book that day');
const told = (await call('GET', '/notifications/mine', { token: ahmed })).data.filter((n) => n.kind === 'cancellation' && /is away/.test(n.message));
ok(told.length === 2, 'Ahmed is told about both');

// 14. Accounts
ok((await call('POST', '/auth/forgot', { body: { phone: '03999999999' } })).status === 200, "forgot password doesn't reveal who has an account");
const changed = await call('POST', '/auth/password', { token: hina, body: { current: 'patient123', next: 'newpass123' } });
ok(changed.status === 200 && (await call('GET', '/auth/me', { token: hina })).status === 401, 'changing the password signs out other devices');
ok((await call('GET', '/auth/me', { token: changed.data.token })).status === 200, 'but not this one');
const staff = (await call('GET', '/staff', { token: owner })).data;
const bilalRow = staff.find((x) => x.name === 'Bilal Ahmed');
const drBilal = await login('03000000012', 'doctor123');
await call('PATCH', `/staff/${bilalRow.id}/active`, { token: owner, body: { active: false } });
ok((await call('GET', '/auth/me', { token: drBilal })).status === 401, 'switching off a staff account signs them out at once');
ok((await call('GET', '/doctors')).data.length === 2, 'and patients can no longer pick that doctor');
await call('PATCH', `/staff/${bilalRow.id}/active`, { token: owner, body: { active: true } });
const pub = (await call('GET', '/doctors')).data[0];
ok(pub.phone === undefined, "doctors' phone numbers are not public");
let last;
for (let n = 0; n < 9; n++) last = await call('POST', '/auth/login', { body: { phone: '03111111119', password: 'guess' } });
ok(last.status === 429, 'guessing passwords is stopped after 8 tries');

// 15. Owner's week
const week = (await call('GET', '/reports/range?days=7', { token: owner })).data;
ok(week.length === 7 && week[0].collected > 0 && week[0].avgWait !== null, "the owner's week has fees and waiting times", week[0]);
ok((await call('GET', '/reports/range', { token: desk })).status === 403, 'only the owner sees it');

// 16. The doctor's numbers and patient histories
const numbers = async (range, token = drAyesha) => call('GET', `/reports/doctor?range=${range}`, { token });
const [w7, m30, y12] = await Promise.all(['7d', '30d', '12m'].map((r) => numbers(r)));
ok(w7.data.buckets.length === 7 && m30.data.buckets.length === 30 && y12.data.buckets.length === 12, 'the doctor sees 7 days, 30 days and 12 months');
ok(w7.data.seen <= m30.data.seen && m30.data.seen <= y12.data.seen && w7.data.seen > 0, 'and longer periods count more visits', [w7.data.seen, m30.data.seen, y12.data.seen]);
ok([w7, m30, y12].every(({ data: d }) => d.buckets.reduce((n, b) => n + b.seen, 0) === d.seen && d.newPeople + d.returningPeople === d.people), 'the bars and the new/returning split add up to the totals');
ok((await numbers('7d', desk)).status === 403 && (await numbers('7d', ahmed)).status === 403, "the front desk and patients can't see a doctor's numbers");
ok((await call('GET', `/reports/doctor?range=30d&doctorId=${sana.id}`, { token: drAyesha })).data.seen === m30.data.seen, "a doctor asking for another doctor's numbers still gets their own");
const mineToTreat = (await call('GET', '/my-patients?q=ahmed raza', { token: drAyesha })).data;
ok(mineToTreat.length >= 1 && mineToTreat[0].name === 'Ahmed Raza', 'the doctor finds a patient by name', mineToTreat);
const past = (await call('GET', `/my-patients/${mineToTreat[0].patientId}`, { token: drAyesha })).data;
ok(past.some((v) => v.note?.findings?.includes('142/90')), 'and reads their history with the notes');
const walkInId = walk.data.patient.id;
ok((await call('GET', `/my-patients/${walkInId}`, { token: drSana })).status === 403, "a doctor can't open patients they don't treat");
ok((await call('GET', '/my-patients', { token: desk })).status === 403, "the front desk can't open medical histories");

// 17. Urdu
const inUrdu = async (path, body) => (await fetch(`${API}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept-Language': 'ur' }, body: JSON.stringify(body) })).json();
const isUrdu = (s) => /[\u0600-\u06FF]/.test(s ?? '');
ok(isUrdu((await inUrdu('/auth/login', { phone: '03111111112', password: 'nope' })).message), 'errors come back in Urdu when asked');
const both = (await call('GET', '/notifications/mine', { token: ahmed })).data;
ok(both.length > 3 && both.every((n) => isUrdu(n.messageUr) && !/undefined|null|NaN/.test(n.message + n.messageUr)), 'every patient message exists in both languages', both.find((n) => !isUrdu(n.messageUr)));
const urduUser = await call('PATCH', '/auth/me', { token: ahmed, body: { lang: 'ur' } });
ok(urduUser.data.lang === 'ur', "the patient's language is remembered");

// 18. The front desk registers someone without booking
const fresh = `0345${String(Date.now()).slice(-7)}`;
const reg = await call('POST', '/patients', { token: desk, body: { name: 'Sadia Noreen', phone: fresh, birthYear: 1988, gender: 'female' } });
ok(reg.status === 201 && reg.data.name === 'Sadia Noreen' && reg.data.family.length === 0, 'the front desk adds a new patient on their own', reg.data);
const twice = await call('POST', '/patients', { token: desk, body: { name: 'Somebody Else', phone: `+92${fresh.slice(1)}` } });
ok(twice.status === 400 && twice.data.message.includes('Sadia Noreen'), 'the same number written another way is not registered twice', twice.data);
ok((await call('POST', '/patients', { token: desk, body: { name: 'No Phone' } })).status === 400, 'a phone number is needed');
ok((await call('POST', '/patients', { token: drAyesha, body: { name: 'X Y', phone: '03001230000' } })).status === 403, "doctors can't register patients");

console.log(`\nAll ${passed} checks passed (today is ${today}).`);
