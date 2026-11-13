import { FolderOpen } from 'lucide-react';
import type { AppModule } from '@/types/module';

export const documentsModule: AppModule = {
  id: 'documents',
  title: 'Documents',
  description: 'Document wallet and expiry',
  icon: FolderOpen,
  path: '/documents',
};
