# Phone numbers and calling from drive mode (2026-12-19)

## Why
On arrival you usually call the friend to say you're downstairs. Today that means leaving Stopwise, finding the contact and dialling. The number should live with the place, and drive mode should offer the call at the moment it's needed.

## Goals
- An optional phone number on every place, including My home.
- My home's number travels in the QR / share link, so a friend who adds your home gets it too.
- Drive mode: a clear call button for the current stop (mockup 2A).
- On arrival at a stop that has a number: a full-screen prompt (mockup 3) with a big "להתקשר ל{name}" button and "בלי להתקשר · לעצירה הבאה". Either one moves on to the next stop.

## Non-goals
- Importing from the phone's contacts (offered separately: it works only on Android, and on iPhone only behind a Safari feature flag).
- Updating a friend's copy when you change your number. They get it only when they scan or paste your link.
- A call prompt at the destination.

## Approaches
- **Full-screen prompt (chosen by the owner).** It replaces the silent switch only when the stop has a number. The call button is huge and you can hit it without looking.
- Bottom sheet: lighter, but the button is smaller and lower. Rejected.
- Phone button on the friend's face (first 2): not clear enough, the owner said. Replaced by 2A, a full-width green "להתקשר ל{name}" under the expected time.

## How it works
- **Data:** `Place.phone?: string` and `Stop.phone?: string`. PlanForm copies it into the stop, like the name. Old saved data has no phone and works as before.
- **Editor:** a `type="tel"` field between name and address (builder call: under the address it would split the address search from its results and "Use my current location"), with a hint. My home gets `autocomplete="tel"` so iOS can offer the owner's own number. Friends get no autofill.
- **Share link:** the JSON array gains an optional 6th element, the phone. Old links still read. `readShare` accepts only digits, spaces, `+ - ( )`, at most 20 characters. Anything else, and the link is rejected as today.
- **Drive, on the road:** when the stop has a phone and isn't the destination, a green full-width `tel:` link-button sits under the expected time.
- **Drive, on arrival:** if the stop has a phone, show the prompt instead of advancing. Further GPS fixes are ignored while it's up.
  - "להתקשר ל…" opens `tel:`, advances, and holds the nav handoff until Stopwise is visible again. Then it opens Waze or Maps for the next stop, as auto-advance does today.
  - "בלי להתקשר" advances exactly like today's auto-advance, nav handoff included.
  - With no tap, the prompt stays until you choose.
  - Stops without a phone behave exactly as today.
- **Wording:** `arrivedAt` in Hebrew becomes "הגעת אל {name}", the singular, in the toast too. New strings go in both he and en.

## Tests
- share: a round trip with a phone, old 5-element links still read, a bad phone is rejected.
- Drive: arrival with a phone shows the prompt and doesn't advance; Skip advances; Call advances; arrival without a phone is unchanged; the call button shows only when there's a number.

## Left to the builder
Exact CSS, the phone icon (drawn in `src/icons.tsx` style), and doc updates (design.md, PRODUCT.md, AGENTS.md).
