import { Target } from 'lucide-react';
import type { AppModule } from '@/types/module';

export const goalsModule: AppModule = {
  id: 'goals',
  title: 'Goals',
  description: 'Goals, milestones and progress',
  icon: Target,
  path: '/goals',
};
