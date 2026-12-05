# Glossary

The domain language of this project. Each term gets one canonical name, a
definition with no implementation details, and the words to avoid. Add terms
as they are resolved (the `domain-modeling` skill does this during
`/grill-with-docs`).

## Language

**User**:
One of the two people who use Bom Time. The first **User** to **sign up** is
the admin, every later one is a member.
_Avoid_: account (that is a sign-in method of a user), customer, member (for users in general)

**Sign-up**:
Becoming a **User** by giving a name and an email and creating a first
**Passkey**. Only possible while the owner has opened sign-up; closed by default.
_Avoid_: registration, invite, onboarding

**Passkey**:
The only way a **User** proves who they are. A **User** can hold several (one
per device or password manager) and always keeps at least one; losing all of
them locks the **User** out.
_Avoid_: password, credential, login

**Language**:
The language a user sees the app in: German or Brazilian Portuguese. Each user
picks their own; before sign-in the browser's language decides, and a new
**User** starts in the language they **signed up** in. Only the app's
own text is translated, never what users write.
_Avoid_: locale (in conversation; fine in code), translation
