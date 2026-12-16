import { Plus_Jakarta_Sans, Inter } from 'next/font/google';
import './globals.css';
import Providers from '@/components/Providers';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
});

export const metadata = {
  title: 'RIXA Posters | Institutional Poster Request & Delivery Portal',
  description:
    'Submit college poster requirements, track design progress, and download completed institutional posters from the RIXA design team.',
};

export default function RootLayout({ children }) {
  const fontClasses = [jakarta.variable, inter.variable].join(' ');

  return (
    <html lang="en" className={fontClasses}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
