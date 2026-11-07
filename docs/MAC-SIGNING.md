# macOS: no "Apple could not verify" for players (Developer ID + notarization)

**What players see today** (macOS 15 and newer, after downloading with Safari or Chrome): *"AAO285" Not Opened - Apple could
not verify "AAO285" is free of malware...* with only *Done* / *Move to Trash*. Right-click > Open no longer skips it (that
worked up to macOS 14). The only way past it today: System Settings > Privacy & Security > *Open Anyway* (once), or
`xattr -dr com.apple.quarantine /Applications/AAO285.app`.

**Why**: Gatekeeper checks every quarantined app for (1) a signature with an Apple *Developer ID Application*
certificate and (2) a notarization ticket from Apple's notary service. Our builds are ad-hoc signed (valid signature, no
Team ID, no ticket). The file format does not matter: zip, dmg and pkg are all treated the same. There is no technical
trick around it from our side; every known "fix" is the user removing the quarantine flag.

**Fix (one-time, the owner's identity is needed)**
1. Apple Developer Program: https://developer.apple.com/programs/enroll/ - 99 USD / year, Apple ID with two-factor,
   enrolment as an individual (passes in a day) or an organisation (D-U-N-S number, up to a few weeks).
2. In https://developer.apple.com/account/resources/certificates make a **Developer ID Application** certificate
   (Keychain Access > Certificate Assistant > Request a Certificate From a Certificate Authority > save to disk; upload
   the request; download the .cer; double-click to put it in the login keychain). Export it with the private key as a
   .p12 (Keychain Access > My Certificates > right-click > Export) with a password - that .p12 is the build secret.
3. App-specific password for notarytool: https://account.apple.com > Sign-In and Security > App-Specific Passwords.
   Team ID: https://developer.apple.com/account (Membership details).
4. On the build Mac, before `npm run dist:mac` (desktop/):
   ```
   export CSC_LINK=/path/to/developer-id.p12  CSC_KEY_PASSWORD='p12 password'
   export APPLE_ID='apple-id@example.com' APPLE_APP_SPECIFIC_PASSWORD='xxxx-xxxx-xxxx-xxxx' APPLE_TEAM_ID='ABCDE12345'
   npm run dist:mac
   ```
   electron-builder (desktop/package.json `build.mac`) then signs AAO285.app with the hardened runtime and
   `build/entitlements.mac.plist`, uploads it to Apple's notary service (`notarize: true`), waits for the ticket and
   staples it; the zips in dist/ carry the stapled app. Without those variables the same command still builds (ad-hoc
   signed, warning "skipped macOS notarization") - nothing else changes.
5. Check before uploading: `scripts/mac-release-check.sh dist/mac-arm64/AAO285.app` must end with
   "RESULT: accepted". Then upload the zips as usual (latest.json sha256, /download links); the in-place updater
   (0.3.5+) swaps the bundle, so updated apps stay notarized as long as every release is built this way.

**Entitlements** (`build/entitlements.mac.plist`): JIT + unsigned executable memory (V8), library validation off
(Electron helpers), network client + server (play.aao285.gg, game servers, native UDP relay), microphone (team voice).
`NSMicrophoneUsageDescription` is in Info.plist (`extendInfo`); without it macOS denies the mic to a packaged app.

**What notarization does not cover**: the Mac runtime (Wine, DXVK) and the game files are downloaded by the app
itself, not by a browser, so they never carry the quarantine flag and Gatekeeper never looks at them. The
`aao285-run.exe` helper runs inside Wine. Nothing to sign there.

**Windows** is the same story with a different CA: SmartScreen wants an Authenticode certificate with reputation
(OWNER-TASKS 38, Certum / SSL.com); the Windows build is the PC's.

**Interim**: the Downloads page and the launcher's Downloads tab show the *Open Anyway* steps; the README in the zip too.
