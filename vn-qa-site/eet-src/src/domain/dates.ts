const pragueDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Prague', year: 'numeric', month: '2-digit', day: '2-digit',
});

/** Calendar days from today in Prague to `isoDate`. 0 = today, negative = past. */
export function daysUntil(isoDate: string, now: Date): number {
  return Math.round((Date.parse(isoDate) - Date.parse(pragueDate.format(now))) / 86_400_000);
}
