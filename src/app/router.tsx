import { createHashRouter, Navigate } from 'react-router-dom';
import { HomePage } from '@/features/home';
import { modules } from '@/app/moduleRegistry';
import RouteTransition from '@/app/RouteTransition';
import ErrorPage from '@/app/ErrorPage';

let startHandled = false;

function HomeOrStart() {
  if (!startHandled) {
    startHandled = true;
    try {
      const saved = JSON.parse(localStorage.getItem('romos.settings') ?? '{}').startPage;
      const title = saved === 'Events' ? 'Calendar' : saved;
      const target = modules.find((m) => m.title === title);
      if (target) return <Navigate to={target.path} replace />;
    } catch {
      /* fall through to Home */
    }
  }
  return <HomePage />;
}

export const router = createHashRouter([
  {
    element: <RouteTransition />,
    errorElement: <ErrorPage />,
    children: [
    { path: '/', element: <HomeOrStart /> },
    { path: '/setup', lazy: () => import('@/features/onboarding/pages/SetupPage').then((m) => ({ Component: m.default })) },
    { path: '/search', lazy: () => import('@/features/home/pages/SearchPage').then((m) => ({ Component: m.default })) },
    { path: '/insights', lazy: () => import('@/features/insights/pages/InsightsPage').then((m) => ({ Component: m.default })) },
    { path: '/settings', lazy: () => import('@/features/settings/pages/SettingsPage').then((m) => ({ Component: m.default })) },
    { path: '/settings/:section', lazy: () => import('@/features/settings/pages/SettingsPage').then((m) => ({ Component: m.default })) },
    ...modules
      .filter((m) => !['vault', 'money', 'documents', 'links', 'ideas', 'tasks', 'events', 'notes', 'goals'].includes(m.id))
      .map((m) => ({ path: m.path, lazy: () => import('@/features/home/pages/ModulePlaceholderPage').then((x) => ({ Component: () => <x.default module={m} /> })) })),
    { path: '/documents', lazy: () => import('@/features/documents/pages/DocumentsPage').then((m) => ({ Component: m.default })) },
    { path: '/documents/new', lazy: () => import('@/features/documents/pages/AddDocumentPage').then((m) => ({ Component: m.default })) },
    { path: '/documents/:id/edit', lazy: () => import('@/features/documents/pages/AddDocumentPage').then((m) => ({ Component: m.default })) },
    { path: '/links', lazy: () => import('@/features/links/pages/LinksPage').then((m) => ({ Component: m.default })) },
    { path: '/links/new', lazy: () => import('@/features/links/pages/AddLinkPage').then((m) => ({ Component: m.default })) },
    { path: '/links/:id/edit', lazy: () => import('@/features/links/pages/AddLinkPage').then((m) => ({ Component: m.default })) },
    { path: '/tasks', lazy: () => import('@/features/tasks/pages/TasksPage').then((m) => ({ Component: m.default })) },
    { path: '/tasks/new', lazy: () => import('@/features/tasks/pages/AddTaskPage').then((m) => ({ Component: m.default })) },
    { path: '/tasks/:id/edit', lazy: () => import('@/features/tasks/pages/AddTaskPage').then((m) => ({ Component: m.default })) },
    { path: '/tasks/projects/new', lazy: () => import('@/features/tasks/pages/AddProjectPage').then((m) => ({ Component: m.default })) },
    { path: '/tasks/projects/:id/edit', lazy: () => import('@/features/tasks/pages/AddProjectPage').then((m) => ({ Component: m.default })) },
    { path: '/events', lazy: () => import('@/features/events/pages/EventsPage').then((m) => ({ Component: m.default })) },
    { path: '/events/new', lazy: () => import('@/features/events/pages/AddEventPage').then((m) => ({ Component: m.default })) },
    { path: '/events/:id/edit', lazy: () => import('@/features/events/pages/AddEventPage').then((m) => ({ Component: m.default })) },
    { path: '/notes', lazy: () => import('@/features/notes/pages/NotesPage').then((m) => ({ Component: m.default })) },
    { path: '/notes/new', lazy: () => import('@/features/notes/pages/AddNotePage').then((m) => ({ Component: m.default })) },
    { path: '/notes/:id/edit', lazy: () => import('@/features/notes/pages/AddNotePage').then((m) => ({ Component: m.default })) },
    { path: '/goals', lazy: () => import('@/features/goals/pages/GoalsPage').then((m) => ({ Component: m.default })) },
    { path: '/goals/new', lazy: () => import('@/features/goals/pages/AddGoalPage').then((m) => ({ Component: m.default })) },
    { path: '/goals/:id/edit', lazy: () => import('@/features/goals/pages/AddGoalPage').then((m) => ({ Component: m.default })) },
    { path: '/inbox', lazy: () => import('@/features/inbox/pages/InboxPage').then((m) => ({ Component: m.default })) },
    { path: '/ideas', lazy: () => import('@/features/ideas/pages/IdeasPage').then((m) => ({ Component: m.default })) },
    { path: '/ideas/new', lazy: () => import('@/features/ideas/pages/AddIdeaPage').then((m) => ({ Component: m.default })) },
    { path: '/ideas/:id/edit', lazy: () => import('@/features/ideas/pages/AddIdeaPage').then((m) => ({ Component: m.default })) },
    { path: '/ideas/decisions/new', lazy: () => import('@/features/ideas/pages/AddDecisionPage').then((m) => ({ Component: m.default })) },
    { path: '/ideas/decisions/:id/edit', lazy: () => import('@/features/ideas/pages/AddDecisionPage').then((m) => ({ Component: m.default })) },
    { path: '/vault', lazy: () => import('@/features/vault/pages/VaultPage').then((m) => ({ Component: m.default })) },
    { path: '/vault/new', lazy: () => import('@/features/vault/pages/AddLoginPage').then((m) => ({ Component: m.default })) },
    { path: '/vault/:id/edit', lazy: () => import('@/features/vault/pages/AddLoginPage').then((m) => ({ Component: m.default })) },
    { path: '/money', lazy: () => import('@/features/money/pages/MoneyPage').then((m) => ({ Component: m.default })) },
    { path: '/money/banks/new', lazy: () => import('@/features/money/pages/AddBankPage').then((m) => ({ Component: m.default })) },
    { path: '/money/banks/:id/edit', lazy: () => import('@/features/money/pages/AddBankPage').then((m) => ({ Component: m.default })) },
    { path: '/money/cards/new', lazy: () => import('@/features/money/pages/AddCardPage').then((m) => ({ Component: m.default })) },
    { path: '/money/cards/:id/edit', lazy: () => import('@/features/money/pages/AddCardPage').then((m) => ({ Component: m.default })) },
    { path: '/money/investments/new', lazy: () => import('@/features/money/pages/AddInvestmentPage').then((m) => ({ Component: m.default })) },
    { path: '/money/investments/:id/edit', lazy: () => import('@/features/money/pages/AddInvestmentPage').then((m) => ({ Component: m.default })) },
    { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);

const preloadRoutes = () => {
  void import('@/features/settings/pages/SettingsPage');
  void import('@/features/home/pages/SearchPage');
  void import('@/features/insights/pages/InsightsPage');
  void import('@/features/vault/pages/VaultPage');
  void import('@/features/money/pages/MoneyPage');
  void import('@/features/notes/pages/NotesPage');
  void import('@/features/goals/pages/GoalsPage');
  void import('@/features/tasks/pages/TasksPage');
  void import('@/features/events/pages/EventsPage');
  void import('@/features/documents/pages/DocumentsPage');
  void import('@/features/links/pages/LinksPage');
  void import('@/features/ideas/pages/IdeasPage');
  void import('@/features/inbox/pages/InboxPage');
};
setTimeout(preloadRoutes, 1500);
