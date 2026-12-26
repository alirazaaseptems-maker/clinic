import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The development badge sits on top of the phone layout's Home tab.
  devIndicators: false,
  // Online with only the home page: every other address leads back to it.
  async redirects() {
    if (process.env.NEXT_PUBLIC_LANDING_ONLY !== "true") return [];
    return ["/login", "/register", "/forgot", "/account", "/display", "/patient/:path*", "/desk/:path*", "/doctor/:path*", "/owner/:path*"].map((source) => ({ source, destination: "/", permanent: false }));
  },
};

export default nextConfig;
