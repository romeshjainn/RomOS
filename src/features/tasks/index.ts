import { ListChecks } from 'lucide-react';
import type { AppModule } from '@/types/module';

export const tasksModule: AppModule = {
  id: 'tasks',
  title: 'Tasks',
  description: 'To-dos and projects',
  icon: ListChecks,
  path: '/tasks',
};
