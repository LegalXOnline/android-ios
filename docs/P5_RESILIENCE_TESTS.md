# P5 resilience batch: how to reproduce and check

Each entry: what went wrong before, and what to check on a phone now.
Automated: `npm test` (`sessionCheck`, `http`, `consultationRules`).

| Bug | Steps | Before | Now |
|---|---|---|---|
| BUG-009 | Sign in, close the app, airplane mode on, open the app | Onboarding screen, session deleted | Home screen, still signed in. The account is checked again when the app returns to the front, and every minute. Only a 401 or 403 signs out |
| BUG-024 | Open My Orders against a server that accepts and never answers | Spinner for good | After 30 s: "Server slow hai, dobara try karo" and Try again |
| BUG-017 | Chat or call for 90 s at ₹20/min | ₹40 | ₹30. After the end, the server's own figure |
| BUG-033 | Send a file in one chat, start a second chat with the same lawyer, open the file | "Not a document from this consultation" | The file opens |
| BUG-034 | Let the balance reach zero in a chat, and in a call | Chat closed, call hung up after 2.5 s | Top-up banner with a countdown for 2 minutes; a top-up carries on, otherwise the server closes it |
| BUG-052 | Open a lawyer with a photo and one without; also Home and the lawyer list | Initials for both | Photo, or initials where there is none |

## Notes

- The first launch after updating, if it is offline, shows "You are still signed
  in" with Try again: there is no remembered profile to open with yet.
- There is no `GET /api/consultations/:id` on the backend. While a consultation
  runs, the cost uses the server's formula (`clientChargeRupees`), capped at the
  minutes paid for. Once it ends, `credits_charged_paise` is shown.
- During the grace the server refuses new messages (402) until the top-up lands.
  The draft is kept.
- **Only a phone build can check the call part of BUG-034.** With two phones: let
  the balance run out, wait more than 30 s so Agora drops both sides, top up, and
  check that sound returns, that a muted microphone is still muted, and that the
  call ends by itself if nobody tops up.
