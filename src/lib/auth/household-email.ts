/** Only the household's own mailboxes sign up or sign in by email (ADR 0035); shared with the forms. */
export const isHouseholdEmail = (email: string) =>
  email.trim().toLowerCase().endsWith("@niekes.com");
