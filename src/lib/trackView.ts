import { supabase } from "@/integrations/supabase/client";

/**
 * Count one view of a house page (once per visitor per house per day, decided on the server).
 * Anonymous: a random id kept in the browser, no personal data. Runs after the page is idle and never throws.
 */
export function trackHostelView(hostelId: string) {
  try {
    const seen = `unistay.viewed.${hostelId}`;
    if (sessionStorage.getItem(seen)) return;
    sessionStorage.setItem(seen, "1");
    let vid = localStorage.getItem("unistay.vid");
    if (!vid) { vid = crypto.randomUUID(); localStorage.setItem("unistay.vid", vid); }
    const send = () => { (supabase as any).rpc("record_hostel_view", { _hostel_id: hostelId, _visitor: vid }).then(() => {}, () => {}); };
    if ("requestIdleCallback" in window) (window as any).requestIdleCallback(send, { timeout: 4000 });
    else setTimeout(send, 1500);
  } catch { /* tracking must never break the page */ }
}
