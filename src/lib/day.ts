/** The calendar day in Lisbon, where the two users live, as YYYY-MM-DD. */
export const lisbonDay = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(now);
