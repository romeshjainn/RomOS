import { StickyNote } from 'lucide-react';
import type { AppModule } from '@/types/module';

export const notesModule: AppModule = {
  id: 'notes',
  title: 'Notes',
  description: 'Notes and quick thoughts',
  icon: StickyNote,
  path: '/notes',
};
