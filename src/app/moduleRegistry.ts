import type { AppModule } from '@/types/module';
import { vaultModule } from '@/features/vault';
import { moneyModule } from '@/features/money';
import { tasksModule } from '@/features/tasks';
import { eventsModule } from '@/features/events';
import { notesModule } from '@/features/notes';
import { documentsModule } from '@/features/documents';
import { goalsModule } from '@/features/goals';
import { ideasModule } from '@/features/ideas';
import { linksModule } from '@/features/links';

/** Add a new module by appending it here. Routes and navigation update automatically. */
export const modules: AppModule[] = [
  vaultModule,
  moneyModule,
  tasksModule,
  eventsModule,
  notesModule,
  documentsModule,
  goalsModule,
  ideasModule,
  linksModule,
];
