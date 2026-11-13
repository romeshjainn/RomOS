import { CalendarDays } from 'lucide-react';
import type { AppModule } from '@/types/module';

export const eventsModule: AppModule = {
  id: 'events',
  title: 'Calendar',
  description: 'Calendar and birthdays',
  icon: CalendarDays,
  path: '/events',
};
