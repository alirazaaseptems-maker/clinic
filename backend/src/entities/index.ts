import { Appointment } from './appointment.entity.js';
import { Doctor } from './doctor.entity.js';
import { Notification } from './notification.entity.js';
import { User } from './user.entity.js';
import { WaitlistEntry } from './waitlist-entry.entity.js';
import { WorkingHours } from './working-hours.entity.js';

export { Appointment, Doctor, Notification, User, WaitlistEntry, WorkingHours };
export const ENTITIES = [User, Doctor, WorkingHours, Appointment, WaitlistEntry, Notification];
