import { Wallet } from 'lucide-react';
import type { AppModule } from '@/types/module';

export const moneyModule: AppModule = {
  id: 'money',
  title: 'Money',
  description: 'Accounts, cards and investments',
  icon: Wallet,
  path: '/money',
};
