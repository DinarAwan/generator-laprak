import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    const aliases = ['laprak\\.my\\.id', 'generator-laprak\\.vercel\\.app'];
    return aliases.flatMap((host) => ['/', '/login', '/dashboard'].map((path) => ({
      source: path,
      has: [{ type: 'host' as const, value: host }],
      destination: `https://www.laprak.my.id${path}`,
      permanent: false,
    })));
  },
};

export default nextConfig;
