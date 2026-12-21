import { cookies } from 'next/headers';
import { AppearanceProvider } from '@/components/appearance';
import { readAppearance, appearanceCookie } from '@/lib/appearance';
import { PortalShell } from '@/components/portal-shell';
import './themes.css';
export default async function Layout({ children }: { children: React.ReactNode }) {
  const initial = readAppearance((await cookies()).get(appearanceCookie)?.value);
  return (
    <AppearanceProvider initial={initial}>
      <PortalShell>{children}</PortalShell>
    </AppearanceProvider>
  );
}
