import { Lightbulb } from 'lucide-react';
import type { AppModule } from '@/types/module';

export const ideasModule: AppModule = {
  id: 'ideas',
  title: 'Ideas',
  description: 'Ideas, ratings and decisions',
  icon: Lightbulb,
  path: '/ideas',
};
