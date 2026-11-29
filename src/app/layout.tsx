import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'SAGI | CasaFast', template: '%s · SAGI | CasaFast' },
  description: 'Sistema de Administración y Gestión Inmobiliaria',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX" className={inter.variable}>
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
