import { lazy, type ComponentType } from "react";

/** React.lazy for a module with a named export (the project's components are not default exports). */
export const lazyNamed = <T extends ComponentType<any>, K extends string>(
  load: () => Promise<Record<K, T>>,
  name: K,
) => lazy(() => load().then((m) => ({ default: m[name] })));
