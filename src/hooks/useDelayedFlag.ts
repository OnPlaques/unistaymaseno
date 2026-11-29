import { useEffect, useState } from "react";

/**
 * Returns true only once `active` has been true for `delay` ms.
 * Use it to show a loader/skeleton only when loading is slow, so quick loads never flash a spinner.
 */
export const useDelayedFlag = (active: boolean, delay = 300) => {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!active) { setShow(false); return; }
    const t = setTimeout(() => setShow(true), delay);
    return () => clearTimeout(t);
  }, [active, delay]);
  return active && show;
};
