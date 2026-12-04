# Design critique: Staff Clock-In Portal

Date: 2026-12-03. Scope: `/login`, `/clock-in`, `/admin/attendance`, `/admin/staff`.
Method: two isolated assessments, a design review (A) and detector plus browser evidence (B).
Snapshot of the run: `.impeccable/critique/2026-12-03T08-35-51Z__src-pages.md`.

## Decisions already made (read first)

- **Tone: keep it calm and plain.** Use the lime accent sparingly. Do not make the UI louder.
- **Mobile is not essential.** Staff log in from work laptops, so phone layout is deprioritised
  (originally P1, now P3). Do not build a phone layout unless asked.
- **Scope: all five issues below**, in the order listed. Nothing has been started yet.
- Commit rules from the project brief still apply: small Conventional Commits, build passes at
  each commit, no `Co-Authored-By` or "Generated with" trailers.

## Score: 26 / 40 (Acceptable)

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 3 | Skeleton flashes twice on login; toast repeats the status view |
| 2 | Match system / real world | 3 | "Make admin" is blunt for a bank |
| 3 | User control and freedom | 2 | A mistaken clock-in can't be undone |
| 4 | Consistency and standards | 3 | "Admin dashboard" is an outline button; "Back" and "Sign out" are underlined text |
| 5 | Error prevention | 3 | One tap commits the clock-in |
| 6 | Recognition over recall | 3 | The `@greenwichbankgroup.com` suffix invites typing the full email |
| 7 | Flexibility and efficiency | 2 | No admin shortcuts or bulk role changes |
| 8 | Aesthetic and minimalist | 3 | Admin header and filter row use a lot of vertical space |
| 9 | Error recovery | 3 | "Something went wrong" is vague; no contact route |
| 10 | Help and documentation | 1 | No help; the office-network rule is explained only after it fails |

## Design specificity

Mostly category-interchangeable. Greenwich-specific: the logo, brand greens, username suffix, WAT
times, the "office Wi-Fi" copy. Generic: logo-over-card on a pale gradient, and a stock Chakra
table with tabs and chips on the admin side. The lime accent `#84b940` appears only inside the
logo, so the UI is one flat green.

## Priority issues (do in this order)

### 1. [P1] Clock-in confirmation is a dead end

- **Problem:** after clocking in, the toast repeats the status text. There is no reassurance and no
  hint that clock-out does not exist, so staff may hunt for it. Error states (offsite, generic)
  give no route to help.
- **Fix:**
  - Remove the success toast.
  - Add one line to the status view, e.g. "You're all set. There's no clock-out."
  - Add "Need help? Contact IT" to the error states, including the offsite message.
  - Keep "Admin dashboard" visually quieter than the clock-in action.
- **Where:** `src/pages/ClockInPage.tsx`, `src/pages/LoginPage.tsx`.
- **Command:** `/impeccable clarify`

### 2. [P2] Flat admin hierarchy

- **Problem:** Export CSV looks like a filter chip. "Make admin" / "Remove admin" repeats on every
  row at the same weight as the data. The header (logo, title, two links, tabs) pushes data down.
- **Fix:**
  - Make Export CSV a distinct button on the right of the filter row.
  - Quiet the row actions; render Remove as a danger text link.
  - Shrink the admin header so the data starts higher.
  - Group the range chips visually as one segmented control (the Today chip is solid green and
    reads as a button).
- **Where:** `src/pages/admin/AdminLayout.tsx`, `AttendanceTab.tsx`, `src/components/admin/DateRangeFilter.tsx`, `ExportButton.tsx`, `StaffTable.tsx`.
- **Command:** `/impeccable layout`

### 3. [P2] Flat brand

- **Problem:** the UI is entirely `brand.600` (`#0a5f35`). The lime never appears, so it feels like
  any green SaaS.
- **Fix:** use lime sparingly, e.g. on the clock-in check mark and the active filter chip. Tint
  the page background from a neutral rather than a green wash. Keep it restrained.
- **Where:** `src/theme/system.ts`, `src/components/AuthLayout.tsx`, `src/pages/ClockInPage.tsx`.
- **Command:** `/impeccable colorize`

### 4. [P3] Semantics and small targets

- **Problem:**
  - `/login` and `/clock-in` have no H1, and no page has a `<main>` landmark.
  - The two admin tabs share the same H1 text, "Admin dashboard".
  - The attendance "Copy record ID" buttons are 36x36 (everything else is 44px or larger).
  - Date and Time column headers both sort on `clockedInAt`, so the two sorts do the same thing.
  - The Show/Hide password `aria-label` may conflict with its visible text.
  - The "—" machine name relies on a tooltip.
- **Fix:** add `<main>` and an H1 on each page, make the Copy buttons 44px, give Date and Time
  distinct sort behaviour (or one combined column), align the password toggle label with its
  visible text.
- **Where:** `src/components/AuthLayout.tsx`, `src/pages/admin/AdminLayout.tsx`, `src/components/admin/AttendanceTable.tsx`, `src/pages/LoginPage.tsx`.
- **Command:** `/impeccable harden`

### 5. [P3] Phone layout (deprioritised)

- **Problem:** at 375px the Staff table shows only Name and Username with Role and the action
  off-screen, the filter chips wrap into cramped rows, and the username input is squeezed by the
  suffix. Tables scroll inside their own wrapper; nothing overflows the page.
- **Fix (only the part that matters on a laptop):** move the `@greenwichbankgroup.com` suffix out
  of the input so a typed username is never clipped, and so users don't type the full email. The
  rest of the phone work is optional.
- **Where:** `src/pages/LoginPage.tsx`, `src/components/admin/StaffTable.tsx`.
- **Command:** `/impeccable adapt`

Finish with `/impeccable polish`.

## What is working (do not break)

- The 80px green "Clock in" button, greeting and date are the strongest hierarchy in the product.
- The status view shows server time in WAT with a drawn check mark; "Clocked in at …" is
  unambiguous.
- Login details: the username is remembered, the cursor lands in the password field on return
  visits, helper text sets expectations, and errors never reveal whether an account exists.

## Persona red flags

- **Casey (distracted, running late):** big outlined "Admin dashboard" button sits above the
  clock-in action; the toast duplicates the status so there is no real confirmation; an office
  Wi-Fi error offers no recourse.
- **Jordan (first-timer):** the suffix beside "firstName.lastName" suggests typing the full email;
  a wrong password clears the password field; the office-network rule is learned only by failing.
- **Sam (accessibility-dependent admin):** no H1 or `<main>` on staff pages gives a screen reader
  nothing to jump to; the machine-name dash relies on a tooltip; the toast is easy to miss.

## Evidence from the automated checks

- **Detector:** `impeccable detect --json src` (about 45 files) returned `[]`; scans of `/login`
  at desktop and at 390x844 also returned `[]`. This is not proof of cleanliness: the detector does
  not judge layout. Authenticated pages were not scanned by the detector.
- **Console:** no errors or warnings on any page.
- **Contrast:** every measured text node passed 4.5:1; the lowest was 7.73. The focus ring is a
  2px green outline at about 4.35:1 (fine for non-text, 3:1).
- **Touch targets:** 44px or larger everywhere except the Copy-ID buttons (36px).
- **Overflow at 375px:** none; tables scroll inside an `overflow-x: auto` wrapper (attendance
  table 760px, staff table 640px, in a 341px wrapper).
- **Headings and landmarks:** see issue 4.
- **Not checked:** a full Tab-order walk, per-element focus checks, pixel-accurate placeholder
  contrast, and the mock error states live (`?mock=...`).

## Minor observations

- The skeleton appears twice on login (header, then content).
- Admins see "Admin dashboard" above the primary clock-in action.
- Make/Remove admin on every row invites mis-clicks; the confirm dialog helps.

## Open questions for the product owner

- What would make the morning screen feel like Greenwich Bank rather than any green app (a
  time-of-day greeting with context, an "on time" indicator)?
- Should Clock in be press-and-hold, since one tap commits an official record?
- Should the admin dashboard be authored as a separate desktop surface from the staff flow?

## Acceptance check after fixes

Re-run `/impeccable critique` and compare against 26/40. Targets: heuristic 10 (help) above 1,
heuristic 3 and 7 above 2, and no landmark or heading findings.
