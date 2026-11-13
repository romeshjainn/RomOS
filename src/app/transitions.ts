import type { CSSProperties } from 'react';

export const routeTransition = {
  durationMs: 320,
  reducedMotionDurationMs: 150,
  easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
  push: { fromX: '8%', fromOpacity: 0 },
  pop: { fromX: '-8%', fromOpacity: 0 },
};

export const routeTransitionVars = {
  '--rt-duration': `${routeTransition.durationMs}ms`,
  '--rt-reduced-duration': `${routeTransition.reducedMotionDurationMs}ms`,
  '--rt-easing': routeTransition.easing,
  '--rt-push-from-x': routeTransition.push.fromX,
  '--rt-push-from-opacity': String(routeTransition.push.fromOpacity),
  '--rt-pop-from-x': routeTransition.pop.fromX,
  '--rt-pop-from-opacity': String(routeTransition.pop.fromOpacity),
} as CSSProperties;
