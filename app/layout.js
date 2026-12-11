import {
  Plus_Jakarta_Sans,
  Inter,
  Montserrat,
  Playfair_Display,
  Space_Grotesk,
  Poppins,
} from 'next/font/google';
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

const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-montserrat',
});

const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-playfair',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-space-grotesk',
});

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-poppins',
});

export const metadata = {
  title: 'Rixa Posters | Institutional AI Poster Creation Platform',
  description:
    'Centralized AI-powered institutional poster creation, branding, and visual design studio for Rixa Posters.',
};

export default function RootLayout({ children }) {
  const fontClasses = [
    jakarta.variable,
    inter.variable,
    montserrat.variable,
    playfair.variable,
    spaceGrotesk.variable,
    poppins.variable,
  ].join(' ');

  return (
    <html lang="en" className={fontClasses}>
      <head>
        {/* Real family names so Fabric canvas text (which cannot use next/font hashed names) renders correctly */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Dancing+Script:wght@400;700&family=Montserrat:wght@500;600;700;800&family=Poppins:wght@400;600;700;800&display=swap"
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
