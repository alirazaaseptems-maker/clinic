import "@fontsource-variable/atkinson-hyperlegible-next";
import "@fontsource-variable/noto-nastaliq-urdu";
import type { Metadata, Viewport } from "next";
import { ToastProvider } from "@/components/ui";
import { AuthProvider } from "@/lib/auth";
import { LANG_SCRIPT, LangProvider } from "@/lib/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: process.env.NEXT_PUBLIC_CLINIC_NAME || "Clinic",
  description: "Book, change and manage clinic appointments",
};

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
