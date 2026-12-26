import "@fontsource-variable/atkinson-hyperlegible-next";
import "@fontsource-variable/noto-nastaliq-urdu";
import type { Metadata, Viewport } from "next";
import { ToastProvider } from "@/components/ui";
import { AuthProvider } from "@/lib/auth";
import { LANG_SCRIPT, LangProvider } from "@/lib/i18n";
import { LANDING_ONLY, PRODUCT_NAME } from "@/lib/product";
import "./globals.css";

export const metadata: Metadata = LANDING_ONLY
  ? { title: `${PRODUCT_NAME}: the clinic queue that runs itself`, description: "Online booking, tokens and a live queue for clinics, in English and Urdu. Patients wait at home, and the front desk, doctors and owner work from one list." }
  : { title: process.env.NEXT_PUBLIC_CLINIC_NAME || "Clinic", description: "Know your turn before you leave home. Book a time, get a token number and follow the queue from your phone." };

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#14275c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LANG_SCRIPT }} />
      </head>
      <body>
        <ToastProvider>
          <AuthProvider>
            <LangProvider>{children}</LangProvider>
          </AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
