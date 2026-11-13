import { KeyRound } from 'lucide-react';
import type { AppModule } from '@/types/module';

export const vaultModule: AppModule = {
  id: 'vault',
  title: 'Vault',
  description: 'Passwords and credentials',
  icon: KeyRound,
  path: '/vault',
};
