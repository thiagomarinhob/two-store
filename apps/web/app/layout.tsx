import type { Metadata } from 'next';
import './globals.css';
import { Manrope } from "next/font/google";
import { cn } from "@/lib/utils";

const manrope = Manrope({ subsets: ['latin'], variable: '--font-sans' });

export const metadata: Metadata = {
  title: 'Moda System',
  description: 'Sistema de Gestão SaaS Multi-Tenant para Lojas de Vestuário',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={cn("font-sans", manrope.variable)}>
      <body>{children}</body>
    </html>
  );
}
