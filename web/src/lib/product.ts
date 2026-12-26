import { activeLang } from "./lang";

/**
 * The product page presents the system itself to clinics. It is shown instead of
 * the clinic's home page when NEXT_PUBLIC_LANDING_ONLY=true, for example on Vercel,
 * and needs neither the API nor the database.
 */
export const LANDING_ONLY = process.env.NEXT_PUBLIC_LANDING_ONLY === "true";
/** "Baari" (باری) is Urdu for "your turn". */
export const PRODUCT_NAME = process.env.NEXT_PUBLIC_PRODUCT_NAME || "Baari";
export const productName = () => (activeLang() === "ur" && PRODUCT_NAME === "Baari" ? "باری" : PRODUCT_NAME);

/** WhatsApp if there is a number, otherwise nowhere. */
export function demoLink(message: string): string | null {
  const wa = (process.env.NEXT_PUBLIC_CONTACT_WHATSAPP ?? "").replace(/\D/g, "").replace(/^00/, "").replace(/^0/, "92");
  return wa ? `https://wa.me/${wa}?text=${encodeURIComponent(message)}` : null;
}
