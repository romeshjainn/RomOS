import { useState } from 'react';
import { Navigate, Outlet, useLocation, useNavigationType } from 'react-router-dom';
import BackButton from './BackButton';
import { isSetupDone, useProfile } from '@/features/settings/profileStore';

import { routeTransitionVars } from './transitions';

type Mode = 'none' | 'push' | 'pop';

export default function RouteTransition() {
  const { pathname } = useLocation();
  const navType = useNavigationType();
  const profile = useProfile();
  const [track, setTrack] = useState({ cur: pathname, prev: pathname });
  if (track.cur !== pathname) setTrack({ cur: pathname, prev: track.cur });

  const setupDone = isSetupDone(profile);
  if (!setupDone && pathname !== '/setup') return <Navigate to="/setup" replace />;

  let mode: Mode = 'none';
  if (track.prev !== pathname) mode = navType === 'PUSH' ? 'push' : 'pop';

  return (
    <div className="safe-top h-full overflow-x-clip" style={routeTransitionVars}>
      <BackButton />
      <div key={pathname} className={`route-${mode} h-full`}>
        <Outlet />
      </div>
    </div>
  );
}
