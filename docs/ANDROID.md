# Arc Launcher on Android

Status: **first build.** It keeps your library, finds and starts the games
installed on the device, finds ROMs in its storage and fetches cover art
and descriptions. It does **not start ROMs yet**: that needs work for each
emulator separately and comes later.

## Install

1. Download `Arc.Launcher_<version>_android-arm64.apk` from the
   [releases page](https://github.com/acosonic/arc-launcher/releases) on the
   phone or tablet.
2. Open it. Android asks to allow installing apps from the browser or file
   manager you opened it with; allow that and continue.

The app is not on Google Play. It needs a 64-bit ARM device (almost every
Android device made since 2017) with Android 7 or later.

## Installed games

Open the menu, choose **Scan** and tap **Find installed games**. The apps
their developers marked as games are ticked; **Show all apps** lists the
rest, for games that are not marked. **Add** puts them in the library with
the name and icon they have on the device, and **Play** starts them.
**Refresh** on a game's page fetches its details again.

The app sees only which apps have a home-screen icon, nothing about what
they contain.

When a game is added, its pictures, trailer, description and genre are read
from its Google Play page, found by the app's package name. **Update
pictures and details** in Scan does that again for the games already in
the library. That request goes from the
device to Google and carries only that name.

## Game files and ROMs

In **Scan**, the first time tap **Allow access**.
Android opens a settings screen: switch on **All files access** for Arc
Launcher and go back. If no screen opens, the switch is in
*Settings → Apps → Special app access → All files access*.

The permission is needed because ROMs are ordinary files in shared storage,
and Android lets an app read those only with this switch. The app reads
folder and file names to recognise games; it sends game *names* to the
metadata service you set up in Settings to get cover art, and nothing else.

Then either choose a folder with **Browse…** or tap **Scan all storage**
(internal storage and memory cards). ROMs found this way are listed in the
library but cannot be started yet.

## What is different from the desktop app

| | Desktop | Android |
|---|---|---|
| Library, favorites, folders, tags, search | yes | yes |
| Scan and metadata | yes | yes |
| Start an installed game | yes | yes |
| Start a ROM in an emulator | yes | not yet |
| Built-in themes | yes | yes |
| Your own themes and templates | yes | not yet (the themes folder is private to the app) |
| Controller navigation | yes | untested |

## For developers

**Layout.** Below 768 px the sidebar becomes a drawer behind a top bar. The
Android back button does what Escape does, and leaves the app at the top
level.

**Trying the phone interface on a computer.** A debug build started with
`ARC_SIMULATE_MOBILE` set behaves like a phone: no launching, the in-app
folder picker, the home folder standing in for internal storage. With the
value `denied` it starts without storage access, to show the screen that
asks for it. A config override gives a phone-sized window:

```sh
echo '{ "app": { "windows": [ { "title": "Arc Launcher", "width": 400, "height": 800, "minWidth": 320, "minHeight": 480 } ] } }' > /tmp/phone.json
ARC_SIMULATE_MOBILE=denied npx tauri dev -c /tmp/phone.json
```

**Android code.** The only Kotlin is the plugin in
`src-tauri/plugins/arc-android`: it reports and requests storage access and
lists the storage volumes, lists installed apps, returns their icons and
starts them. The Android project itself
(`src-tauri/gen/android`) is not in the repository; the workflow generates
it with `tauri android init`.

**Launcher icon.** The Android build uses [Orbita](../design/android/03-orbita.svg).
The [six designs](../design/android/) keep the rocket and background in
separate SVG groups. Compare the [rounded](../design/android/pregled.png)
and [circular](../design/android/krug.png) previews. The workflow copies
the packaged layers from [android-adaptive](../src-tauri/icons/android-adaptive/).

**Build.** `.github/workflows/android-build.yml` builds the `.apk` on every
pull request (kept as a workflow artifact) and on version tags (attached to
the release). To build on your own machine you need the Android SDK and NDK
and `NDK_HOME` set; then `npx tauri android init` once and
`npx tauri android build --apk --target aarch64`.

**Signing.** Android installs an update only when it is signed with the same
key as the installed app. The workflow signs with the key in the repository
secrets `ANDROID_KEYSTORE_BASE64` (the keystore file, base64),
`ANDROID_KEYSTORE_PASSWORD` and `ANDROID_KEY_ALIAS`. Without them it signs
with a key made for that run alone: the `.apk` installs, but the next build
will not install over it until the old one is uninstalled (which also
removes its library). Keep the keystore safe: if it is lost, nobody can
publish an update that installs over the existing app.
