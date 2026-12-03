import type { Metadata } from 'next';
import { Toaster } from 'sonner';
import '@/styles/globals.css';
import '@/styles/dashboard.css';
import '@/styles/refinements.css';
export const metadata: Metadata = {
  title: { default: 'Affan Boutique · Administration', template: '%s · Affan Boutique' },
  description: 'The Affan Boutique commerce and brand studio.',
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster position="bottom-right" richColors closeButton />
      </body>
    </html>
  );
}
