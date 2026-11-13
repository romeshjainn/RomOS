import { FeedbackHost } from '@/components/common/Feedback';
import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import { useReminders } from '@/services/reminders';
import { useShareTarget } from '@/services/shareTarget';

export default function App() {
  useReminders();
  useShareTarget();
  return (
    <>
      <RouterProvider router={router} />
      <FeedbackHost />
    </>
  );
}
