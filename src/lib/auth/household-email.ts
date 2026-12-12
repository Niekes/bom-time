/** Only the household's own mailboxes sign up or sign in by email (ADR 0035); apart, so sign-up needs no mailer. */
export const isHouseholdEmail = (email: string) =>
  email.trim().toLowerCase().endsWith("@niekes.com");
