import type { ValueTransformer } from 'typeorm';

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Keeps DATETIME columns as clinic-local strings ("YYYY-MM-DD HH:mm:ss") in code.
 * TypeORM turns DATETIME values into Date objects using the server's local zone,
 * and mysql2 writes Date objects back in that same zone, so reading the local
 * parts gives back exactly the wall-clock value stored in MySQL on any machine.
 */
export const localDateTime: ValueTransformer = {
  from: (v: unknown) =>
    v instanceof Date
      ? `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())} ${pad(v.getHours())}:${pad(v.getMinutes())}:${pad(v.getSeconds())}`
      : v,
  to: (v: unknown) => v,
};
