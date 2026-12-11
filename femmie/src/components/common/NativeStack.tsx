import React, { createContext, useCallback, useContext, useEffect, useId, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ScreenStack, ScreenStackItem } from 'react-native-screens';
import { backTitleFor, popRoutes, type KeyedRoute } from '../../lib/nativeStack';
import { colors } from '../../theme/colors';
import { fontSize, spacing } from '../../theme/tokens';

export interface StackScreen extends KeyedRoute {
  render: () => React.ReactNode;
  /** The large title that collapses on scroll. Defaults to true. */
  largeTitle?: boolean;
  /** One native bar button on the right of the bar. */
  action?: { label: string; onPress: () => void };
  /** Busy: the back button is hidden and the edge swipe does nothing. */
  locked?: boolean;
}

interface Props<R extends StackScreen> {
  /** The stack, root first. The wrapper never holds navigation state: callers derive this from theirs. */
  routes: readonly R[];
  /** The system popped screens (swipe, back button, long-press menu). `remaining` is what is still open. Not needed for a stack of one. */
  onPopped?: (remaining: readonly R[]) => void;
}

export interface SheetSpec {
  title: string;
  locked: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

interface SheetHost {
  set: (id: string, spec: SheetSpec | null) => void;
}

const SheetHostContext = createContext<SheetHost | null>(null);

/**
 * What `common/Sheet` calls to show itself as a native form sheet on the nearest stack. Keeps the
 * sheet in the stack's own `UINavigationController`, so it presents over the real screen.
 */
export function useSheetHost(): SheetHost {
  const host = useContext(SheetHostContext);
  if (!host) throw new Error('Sheet needs a NativeStack above it');
  return host;
}

/**
 * The one native navigation stack (`react-native-screens`, D-044): a real `UINavigationController`
 * with a large title that collapses on scroll, the system back button and the edge swipe. Screens
 * never import `react-native-screens`; they hand over routes. Each screen's first child must be its
 * ScrollView with `contentInsetAdjustmentBehavior="automatic"`, so the large title tracks it.
 * Sheets (`common/Sheet`) are form-sheet items of the same stack (D-045).
 */
export function NativeStack<R extends StackScreen>({ routes, onPopped }: Props<R>) {
  const [sheets, setSheets] = useState<Record<string, SheetSpec>>({});
  const host = useMemo<SheetHost>(
    () => ({
      set: (id, spec) =>
        setSheets((prev) => {
          if (!spec) {
            if (!(id in prev)) return prev;
            const { [id]: _gone, ...rest } = prev;
            return rest;
          }
          return { ...prev, [id]: spec };
        }),
    }),
    [],
  );

  const handleDismissed = useCallback(
    (key: string, count: number) => {
      const remaining = popRoutes(routes, key, count);
      if (remaining !== routes) onPopped?.(remaining);
    },
    [routes, onPopped],
  );

  return (
    <SheetHostContext.Provider value={host}>
      <ScreenStack style={styles.stack}>
        {routes.map((route, i) => (
          <ScreenStackItem
            key={route.key}
            screenId={route.key}
            style={StyleSheet.absoluteFill}
            contentStyle={styles.ground}
            gestureEnabled={!route.locked}
            onDismissed={(e) => handleDismissed(route.key, e.nativeEvent.dismissCount)}
            headerConfig={{
              title: route.title,
              largeTitle: route.largeTitle ?? true,
              largeTitleHideShadow: true,
              backTitle: backTitleFor(routes, i),
              hideBackButton: route.locked,
              // iOS 26.2 (driven): an opaque bar, or a bar that is not translucent, hides either the collapsed
              // inline title or the large title. A translucent bar with transparent backgrounds shows both,
              // and the system blur draws the bar once content scrolls under it. Screens inset themselves
              // through their ScrollView's `contentInsetAdjustmentBehavior="automatic"`.
              translucent: true,
              color: colors.actionFill, // the bar tint: back chevron and bar buttons
              titleColor: colors.text,
              largeTitleColor: colors.text,
              backgroundColor: 'transparent',
              largeTitleBackgroundColor: 'transparent',
              headerRightBarButtonItems: route.action
                ? [
                    {
                      type: 'button',
                      title: route.action.label,
                      onPress: route.action.onPress,
                      accessibilityLabel: route.action.label,
                    },
                  ]
                : undefined,
            }}
          >
            <RouteBody render={route.render} />
          </ScreenStackItem>
        ))}
        {Object.entries(sheets).map(([id, sheet]) => (
          <ScreenStackItem
            key={`sheet-${id}`}
            screenId={`sheet-${id}`}
            stackPresentation="formSheet"
            sheetAllowedDetents="fitToContents"
            sheetGrabberVisible
            gestureEnabled={!sheet.locked}
            onDismissed={sheet.onClose}
            contentStyle={styles.sheetGround}
            headerConfig={{ hidden: true }}
          >
            <View style={styles.sheetBody}>
              <Text style={styles.sheetTitle} accessibilityRole="header">
                {sheet.title}
              </Text>
              {sheet.children}
            </View>
          </ScreenStackItem>
        ))}
      </ScreenStack>
    </SheetHostContext.Provider>
  );
}

/**
 * A screen's body. Memoised on `render`, so a sheet opening or closing (state of the stack) does not
 * re-render every screen, and a sheet's own render cannot loop back through the stack.
 */
const RouteBody = React.memo(function RouteBody({ render }: { render: () => React.ReactNode }) {
  return <>{render()}</>;
});

/** Registers a sheet with the stack while `visible`. Used by `common/Sheet` only. */
export function useSheetRegistration(visible: boolean, spec: SheetSpec) {
  const host = useSheetHost();
  const id = useId();
  // Runs on every render so the sheet's content stays current; the host's state is its own.
  useEffect(() => {
    host.set(id, visible ? spec : null);
  });
  useEffect(() => () => host.set(id, null), [host, id]);
}

const styles = StyleSheet.create({
  stack: { flex: 1 },
  ground: { flex: 1, backgroundColor: colors.background },
  sheetGround: { backgroundColor: colors.surface },
  sheetBody: { gap: spacing.lg, paddingHorizontal: spacing.xl, paddingTop: spacing.xl, paddingBottom: spacing.xxl },
  sheetTitle: { fontSize: fontSize.title, fontWeight: '700', color: colors.text },
});
