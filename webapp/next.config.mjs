import path from 'node:path'

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.join(import.meta.dirname),
  async rewrites() {
    const target = process.env.API_PROXY_TARGET ?? 'http://127.0.0.1:8000'
    return [{ source: '/api/:path*', destination: `${target}/api/:path*` }]
  },
}

export default nextConfig
