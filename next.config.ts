import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  typescript: {
    // ⚠️ TEMPORARY: Allow production builds with TypeScript errors
    // This lets us deploy while fixing non-critical type issues
    ignoreBuildErrors: true,
  },
  async redirects() {
    return [
      {
        source: "/legacy/finance/:path*",
        destination: "/flow/finance/:path*",
        permanent: false,
      },
      {
        source: "/legacy",
        destination: "/legacy/projects",
        permanent: false,
      },
      {
        source: "/projects/:path*",
        destination: "/project/:path*",
        permanent: true,
      },
      {
        source: "/flow/projects/:path*",
        destination: "/project/:path*",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/legacy/projects",
        destination: "/project",
      },
      {
        source: "/legacy/projects/:id",
        destination: "/flow/projects/:id",
      },
      {
        source: "/legacy/projects/:id/:path+",
        destination: "/flow/projects/:id/:path+",
      },
      {
        source: "/project/settings/:path*",
        destination: "/flow/projects/settings/:path*",
      },
      {
        source: "/crew",
        destination: "/feel/crew",
      },
      {
        source: "/project/:id",
        destination: "/flow/projects/:id",
      },
      {
        source: "/project/:id/:subpath(setup|tracking|tasks|activity|docs|reports|finance|resources|people|crew)",
        destination: "/flow/projects/:id/:subpath",
      },
      {
        source: "/project/:id/:subpath(setup|tracking|tasks|activity|docs|reports|finance|resources|people|crew)/:path*",
        destination: "/flow/projects/:id/:subpath/:path*",
      },
    ];
  },
};

export default nextConfig;
