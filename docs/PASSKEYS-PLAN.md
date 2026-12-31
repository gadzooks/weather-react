# Passkeys instead of Google sign-in

Plan, written 2026-12-28. **Status: parked, not started.** Build it only
when asked.

## Goal

Members sign in with a passkey (Face ID, Touch ID, a security key) in place
of "Sign in with Google". Google then learns nothing about who uses the
app, the app loads no Google script and shows no consent screen, and the
unverified-brand screen goes away.

What stays as it is: the session token and refresh token
(`api/session.ts`, Worker `auth.ts`), the roles (`admin`, `user`, `none`),
`useAccount` and `can('tripReports')`, `FEATURE_ROLE`, the Worker's
`requireRole(env.TRIP_REPORTS_ROLE)`, and Turnstile for visitors who don't
sign in.

### Not in scope

- Passwords, magic links by email, or any other way to sign in.
- Syncing passkeys between the `weekendwanderings.com` and `onrender.com`
  environments: they can't share passkeys (see Limitations).

## Decisions

- **Access by invite link, not by email.** A passkey proves "the same
  device or synced keychain as last time", not who someone is. The admin
  creates a one-time link on `/members` with a label ("Sam") and a role;
  opening it makes a passkey and the account. Removing someone works as it
  does today.
- **Open sign-up stays possible**, for the "signed in, no features" tier:
  anyone can make a passkey account with role `none`, behind Turnstile so
  bots can't fill KV.
- **Admins by account id**, not email: `ADMIN_EMAILS` becomes
  `ADMIN_USER_IDS` (a secret), or a `role: admin` on the account in KV.
- **Libraries:** `@simplewebauthn/server` in the Worker (runs on Workers,
  uses WebCrypto) and `@simplewebauthn/browser` in the app.
- **Challenges are signed, not stored.** The sign-in challenge is
  HMAC-signed with the session secret and a time stamp (as the session
  token is), so there is no KV write and read straight after it, which KV
  can't promise to see.
- **Switch over without lockout:** the admin, still signed in with Google,
  adds a passkey from Settings first; Google comes out only after that
  works.

## How it works

### Worker (weather-expressjs)

| File | Change |
| --- | --- |
| `src/worker/routes/session.ts` | `POST /auth/passkey/register/options`, `/register/verify`, `/login/options`, `/login/verify`. Register takes an invite code (or Turnstile for open sign-up). Verify issues the usual session and refresh token |
| `src/worker/accounts.ts` | Accounts by id: KV `account:<id>` → `{ label, role, addedBy, addedAt }`; `cred:<credentialId>` → `{ accountId, publicKey, counter, transports, createdAt }`; `invite:<code>` → `{ label, role, createdBy }` with a 7-day TTL, deleted on use. `roleFor` reads the account |
| `src/worker/routes/admin.ts` | `/admin/users` lists accounts by label; `POST /admin/invites` makes a link, `DELETE /admin/invites/:code` cancels it; remove deletes the account and its passkeys and refresh tokens |
| `src/worker/env.ts`, `wrangler.toml` | Per env: `PASSKEY_RP_ID` (prod `weekendwanderings.com`, staging the same or the dev host) and `PASSKEY_ORIGINS` (the app origins allowed); drop `GOOGLE_CLIENT_ID` at the end |
| `src/worker/auth.ts` | Drop `verifyGoogleIdToken` and the JWKS cache at the end |
| Tests | Register and sign-in with a test authenticator (SimpleWebAuthn's test helpers or a fixed key); wrong origin or RP ID → 401; used or expired invite → 400; removed account → refresh gives `none` |

### App (weather-react)

| File | Change |
| --- | --- |
| `src/api/session.ts` | `signInWithPasskey()`, `registerPasskey(invite?)`; the user has `label` in place of email, name and picture |
| `src/api/googleSignIn.ts`, `account/GoogleSignInButton.tsx` | Removed at the end |
| `account/AccountSetting.tsx` | "Sign in with passkey" (one solid button), "Create an account" for open sign-up; signed in: "Signed in as Sam", "Add a passkey on this device", Sign out |
| New `account/InvitePage.tsx` (lazy, `/invite/:code`) | "Sam, make a passkey to see trip reports", one button, then back to where they were |
| `account/MembersPage.tsx` | Rows by label with their passkeys' dates; "Invite someone" makes a link to copy or share (the share sheet, `utils/sharePage.ts`); open invites with Cancel |
| `privacy/PrivacyPage.tsx` | No Google section; we keep a public key per passkey, the label the admin gave, and when it was last used. Change it in the same commit |
| `CLAUDE.md`, `docs/UX-DESIGN.md` | Accounts paragraph, Members section |

## Milestones

### M1. Spike on the iPhone

A throwaway page on dev that registers and signs in with a passkey, run in
Safari and in the home-screen app (standalone), on iOS and a Mac. Also try
the QR code from a laptop. **Go / no-go:** if the home-screen app can't use
passkeys, stop here and keep Google.

### M2. Worker: accounts, passkeys, invites

The routes and KV records above, beside Google sign-in (both work). Tests
in jest and the cf tests. Staging, then prod.

### M3. App: sign in with a passkey, invite page

`signInWithPasskey`, the Settings buttons, `/invite/:code`, "Add a passkey
on this device". Google's button stays for now. Dev, then prod.

### M4. Move existing people over

The admin adds a passkey while signed in with Google, and a Google-era
member (`user:<email>`) becomes an account when they add one. Each
existing member gets an invite link, or adds a passkey while signed in
with Google. Check that each one can sign in with the passkey alone.

### M5. Members page by label

Invites, labels, passkey dates, Remove. `ADMIN_EMAILS` gives way to admin
accounts.

### M6. Take Google out

Remove Google sign-in from the app and Worker, the `user:<email>` records,
`GOOGLE_CLIENT_ID`, the `ADMIN_EMAILS` secret, and the OAuth client in
Google Cloud (project `weekend-wanderings-weather`). Update `/privacy`,
CLAUDE.md, UX-DESIGN.md and the Worker's docs.

## Limitations

1. **No email, name or picture**: people are known by the label on their
   invite.
2. **Recovery**: passkeys sync through iCloud Keychain or Google Password
   Manager, so a new phone usually just works. Someone who loses every
   device needs a new invite. There is no "forgot password".
3. **One set of passkeys per domain**: one passkey covers prod and every
   `*.weekendwanderings.com` host. `onrender.com` is a public suffix, so dev
   and QA each need their own passkeys, made on that host.
4. **Older devices**: iOS 16+, Android 9+ or a recent desktop browser. A
   laptop without a passkey signs in by scanning a QR code with the phone.
5. **Open sign-up has no identity**: Turnstile on registration, and
   accounts with role `none` and no sign-in for 90 days are deleted.

## Risks

- The iPhone home-screen app is the case to prove first (M1).
- Passkeys made on dev's own domain can't be used on prod and the other
  way round: testing needs a passkey on each.
- Locking the admin out during the switch: M4 must be checked before M6.

## When to revisit

When Google's sign-in gets in the way (the popup on the iPhone, the brand
screen, a member without a Google account), or when members are added
often enough that invite links beat typing emails.
