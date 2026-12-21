import { cookies } from 'next/headers';
import { AppearanceProvider } from './appearance';
import { appearanceCookie, readAppearance } from '@/lib/appearance';
import '@/app/themes.css';

export async function ThemedPage({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  // Older releases stored the preference on the portal host alone.
  const initial = readAppearance(
    jar.get(appearanceCookie)?.value ?? jar.get('pce_appearance')?.value,
  );
  return <AppearanceProvider initial={initial}>{children}</AppearanceProvider>;
}
