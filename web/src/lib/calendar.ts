import { CLINIC_NAME, type Appointment } from "./api";
import { TIME_ZONE } from "./format";

const stamp = (v: string) => v.replace(/[-:]/g, "").replace(" ", "T");
const text = (v: string) => v.replace(/([\\;,])/g, "\\$1").replace(/\n/g, "\\n");

/** Saves a visit as a calendar file, which phones and computers open in their own calendar. */
export function downloadCalendar(a: Appointment) {
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Clinic//Visits//EN", "BEGIN:VEVENT",
    `UID:visit-${a.id}@clinic`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d{3}/g, "")}`,
    `DTSTART;TZID=${TIME_ZONE}:${stamp(a.startAt)}`,
    `DTEND;TZID=${TIME_ZONE}:${stamp(a.endAt)}`,
    `SUMMARY:${text(`Dr ${a.doctor.name}, ${a.patient.name}`)}`,
    `LOCATION:${text([CLINIC_NAME, a.doctor.room].filter(Boolean).join(", "))}`,
    `DESCRIPTION:${text(`Token ${a.tokenNo ?? ""}. Booking number ${a.id}.`)}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Clinic visit", "TRIGGER:-PT1H", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ];
  const url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `clinic-visit-${a.id}.ics`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
