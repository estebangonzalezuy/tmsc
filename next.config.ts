import type { NextConfig } from "next";

// Motion, Now (the survey report) is built in the playground app and served here as a
// zone: /motionnow (and /mntakeaways, the same report opened on its Takeaways) plus the playground's own assets (/playground-static/*) and the fonts it
// shares (/shared/fonts/mb/*) are passed through to it, so the address stays on this domain.
const PLAYGROUND = process.env.PLAYGROUND_ORIGIN ?? "https://playground.estebangonzalez.co";

const nextConfig: NextConfig = {
  // /resources came down when the Directory grew to cover it. The URL was in
  // the nav for months and is in old newsletter issues, so it forwards rather
  // than 404s. Permanent, because it is not coming back.
  async redirects() {
    return [
      { source: "/resources", destination: "/directory", permanent: true },
      // The owner's private board. Only a short address: the board itself asks
      // for their Claude session. Temporary, so it can point elsewhere later.
      { source: "/tablero", destination: "https://claude.ai/artifact/7FEwzpnhwSDNexX1gDGU3W", permanent: false },
    ];
  },
  // The references shelf is plain HTML in public/references/ (built by
  // scripts/references/build.mjs). public/ does no directory-index
  // resolution, so the bare path is mapped to its index by hand.
  async rewrites() {
    return [
      { source: "/references", destination: "/references/index.html" },
      { source: "/motionnow", destination: `${PLAYGROUND}/motionnow` },
      { source: "/mntakeaways", destination: `${PLAYGROUND}/mntakeaways` },
      { source: "/playground-static/:path+", destination: `${PLAYGROUND}/playground-static/:path+` },
      { source: "/shared/fonts/mb/:path+", destination: `${PLAYGROUND}/shared/fonts/mb/:path+` },
    ];
  },
};

export default nextConfig;
