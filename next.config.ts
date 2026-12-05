import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    // The Bank Accounts page is the home page.
    return [{ source: "/", destination: "/bank-accounts", permanent: false }];
  },
};

export default nextConfig;
