import { Link2 } from 'lucide-react';
import type { AppModule } from '@/types/module';

export const linksModule: AppModule = {
  id: 'links',
  title: 'Links',
  description: 'Saved links and tags',
  icon: Link2,
  path: '/links',
};
