# Glossary

The domain language of this project. Each term gets one canonical name, a
definition with no implementation details, and the words to avoid. Add terms
as they are resolved (the `domain-modeling` skill does this during
`/grill-with-docs`).

## Language

**User**:
One of the two people who use Bom Time. The owner is the admin, the other
user is a member. Nobody can sign up; both accounts are created up front.
_Avoid_: account (that is a sign-in method of a user), customer, member (for users in general)

**Language**:
The language a user sees the app in: German or European Portuguese. Each user
picks their own; before sign-in the browser's language decides. Only the app's
own text is translated, never what users write.
_Avoid_: locale (in conversation; fine in code), translation
