import { Appointment } from './appointment.entity.js';
import { Doctor } from './doctor.entity.js';
import { FamilyMember } from './family-member.entity.js';
import { Notification } from './notification.entity.js';
import { PhoneCode } from './phone-code.entity.js';
import { TimeOff } from './time-off.entity.js';
import { User } from './user.entity.js';
import { VisitNote } from './visit-note.entity.js';
import { WaitlistEntry } from './waitlist-entry.entity.js';
import { WorkingHours } from './working-hours.entity.js';

export { Appointment, Doctor, FamilyMember, Notification, PhoneCode, TimeOff, User, VisitNote, WaitlistEntry, WorkingHours };
export const ENTITIES = [User, FamilyMember, Doctor, WorkingHours, TimeOff, Appointment, VisitNote, WaitlistEntry, Notification, PhoneCode];
