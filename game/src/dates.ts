/** The player's own calendar day (not UTC) as YYYY-MM-DD, so daily things change at their midnight. `ago` counts days back. */
export function dayKey(ago = 0): string {
  const n = new Date(), d = new Date(n.getFullYear(), n.getMonth(), n.getDate() - ago);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
