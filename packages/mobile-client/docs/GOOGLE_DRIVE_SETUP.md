# Google Drive setup for Android

The Android app signs users in directly with Google and stores budget backups
in a visible `My Finances Backups` folder in their Drive. No sync server or
Firebase project is used.

The current development build still uses the Android application ID
`org.actualbudget`. Choose a unique application ID for My Finances before
publishing, then use that ID when creating the OAuth client.

Before building the APK:

1. Create a project in the [Google Cloud Console](https://console.cloud.google.com/).
2. Enable the Google Drive API and configure the OAuth consent screen.
3. For local development, create an Android OAuth client with package name
   `org.actualbudget`. For release builds, use the unique application ID chosen
   for My Finances.
4. Add the SHA-1 fingerprints for the APK signing certificates you use. The
   debug certificate is used for local builds; the release certificate is
   used for distributed APKs.
5. Add test users to the consent screen while the app is in testing mode.

The app requests basic Google profile access at sign-in. The first automatic
backup separately requests the `drive.file` permission, which lets My Finances
create and update only its own backup files. Google may require app verification
before the OAuth project can be used by everyone.

Backups are ZIP files in the My Finances export format and are not encrypted by My Finances
Budget. Protect access to the Google account and Drive files accordingly.
