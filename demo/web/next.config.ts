import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

function findLanHost() {
  return Object.values(networkInterfaces())
    .flat()
    .find((address) => address?.family === "IPv4" && !address.internal)?.address;
}

export default function config(phase: string): NextConfig {
  const lanHost = phase === PHASE_DEVELOPMENT_SERVER ? findLanHost() : undefined;

  return {
    cacheComponents: true,
    partialPrefetching: true,
    allowedDevOrigins: lanHost ? [lanHost] : [],
    env: { NEXT_PUBLIC_LAN_HOST: lanHost ?? "" },
    turbopack: {
      rules: {
        "*.css": {
          loaders: ["@tailwindcss/turbopack"],
          as: "*.css",
        },
      },
    },
  };
}
