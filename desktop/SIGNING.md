# Signing the desktop app and its updates

The updater only installs a release whose installer matches a signed `SHA256SUMS`.
Until `update-key.js` holds a public key, it sends the user to the releases page instead.

## Update manifest (ed25519)

1. Once, on a trusted machine: `node scripts/sign-update-manifest.js --generate-key > update-signing.pem`.
   This writes the public key into `update-key.js` (commit it) and prints the private key.
2. Store the private key as the GitHub secret `RUNELAY_UPDATE_SIGNING_KEY`, then delete the local file.
3. In the release job, after downloading the desktop artifacts and before `gh release create`:
   `RUNELAY_UPDATE_SIGNING_KEY="${{ secrets.RUNELAY_UPDATE_SIGNING_KEY }}" node desktop/scripts/sign-update-manifest.js dist/desktop`.
   It adds `SHA256SUMS` and `SHA256SUMS.sig` to `dist/desktop`, which the existing `dist/desktop/*` upload publishes.

## macOS (Developer ID, hardened runtime, notarization)

`hardenedRuntime` is on, with `build/entitlements.mac.plist`. Local builds stay ad hoc (`identity: "-"`).
For releases, drop `CSC_IDENTITY_AUTO_DISCOVERY: "false"`, pass `-c.mac.identity="Developer ID Application: <name> (<team>)" -c.mac.notarize=true` and set:

- `CSC_LINK`: base64 of the Developer ID Application `.p12`
- `CSC_KEY_PASSWORD`: its password
- `APPLE_API_KEY` (path to the `.p8`), `APPLE_API_KEY_ID`, `APPLE_API_ISSUER`: App Store Connect key for notarization

With a real Developer ID, remove `com.apple.security.cs.disable-library-validation` from the entitlements.

## Windows (Authenticode)

- `WIN_CSC_LINK`: base64 of the code signing `.pfx` (or an EV/cloud signing setup supported by electron-builder)
- `WIN_CSC_KEY_PASSWORD`: its password
