/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['pg'],
  pageExtensions: ['ts', 'tsx', 'js', 'jsx'].filter((ext) => !ext.includes('test')),
  webpack: (config) => {
    config.module.rules.push({
      test: /\\.(test|spec)\\.(ts|tsx)$/,
      use: 'ignore-loader',
    });
    return config;
  },
};

export default nextConfig;
