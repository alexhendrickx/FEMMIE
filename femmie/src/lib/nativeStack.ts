/**
 * Pure rules of the native stack wrapper (`components/common/NativeStack`): which routes remain
 * after the system popped some, and what the back button says. No react-native import, so jest runs it.
 */

export interface KeyedRoute {
  key: string;
  title: string;
}

/**
 * The system already popped `count` screens (a swipe, the back button, or the long-press back menu,
 * which can pop several) and reports it on the screen `key`. Returns the routes JS must keep.
 * The root never leaves. A report that cannot be ours is ignored, so a late or duplicate event never
 * eats a screen: an unknown key, or a single pop reported for a screen that is not on top.
 */
export function popRoutes<T extends KeyedRoute>(routes: readonly T[], key: string, count: number): readonly T[] {
  if (!Number.isInteger(count) || count < 1 || routes.length <= 1) return routes;
  if (!routes.some((r) => r.key === key)) return routes;
  if (count === 1 && routes[routes.length - 1].key !== key) return routes;
  return routes.slice(0, Math.max(1, routes.length - count));
}

/** What the system back button says on route `index`: the title of the route below it. */
export function backTitleFor(routes: readonly KeyedRoute[], index: number): string | undefined {
  return index > 0 ? routes[index - 1].title : undefined;
}
