/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ['sharp', 'cloudinary', 'nodemailer', 'bcryptjs'],
};

export default nextConfig;
