/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  reactStrictMode: true,
  // Le streaming SSE ne doit jamais être bufferisé ni limité.
  experimental: {
    proxyTimeout: 300_000,
  },
  // Les Route Handlers gèrent eux-mêmes le streaming (ReadableStream).
  // Aucune limite de body parser sur l'App Router par défaut.
};

export default nextConfig;
