import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@/styles/global.css';

export const metadata: Metadata = {
  title: 'Orderbook | Hyperliquid',
  description: 'Live orderbook widget for BTC and ETH perpetuals',
  icons: { icon: '/favicon.svg' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-ob-bg-page font-mono text-ob-primary antialiased">
        {children}
      </body>
    </html>
  );
}
