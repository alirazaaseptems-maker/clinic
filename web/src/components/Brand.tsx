import Link from "next/link";
import { CLINIC_NAME } from "@/lib/api";

/** A lamp in an open doorway: we are open, come in. */
export function BrandMark({ size = 34, onInk }: { size?: number; onInk?: boolean }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 34 34" aria-hidden="true">
      <rect width="34" height="34" rx="9" fill={onInk ? "#fff" : "#14275c"} />
      <path d="M9 27V17a8 8 0 0 1 16 0v10" fill="none" stroke={onInk ? "#14275c" : "#fff"} strokeWidth="3" strokeLinecap="round" />
      <circle cx="17" cy="18" r="3.6" fill="#ffc53d" />
    </svg>
  );
}

export function Brand({ onInk, href = "/", name = CLINIC_NAME }: { onInk?: boolean; href?: string; name?: string }) {
  return (
    <Link href={href} className="brand">
      <BrandMark onInk={onInk} />
      <span className="nav-label">{name}</span>
    </Link>
  );
}
