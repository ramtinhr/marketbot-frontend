import { ThemedPage } from '@/components/themed-page';
import { PortalShell } from '@/components/portal-shell';
import './themes.css';

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ThemedPage>
      <PortalShell>{children}</PortalShell>
    </ThemedPage>
  );
}
