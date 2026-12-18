Title: ios: Declare the required-reason APIs NSH's runtime calls, and stop reading AppleTemperatureUnit

## Description

NSH's runtime is linked into every iOS app's executable, so App Store Connect counts the APIs it calls as the app's own: each app's privacy manifest has to declare them, with an approved reason, or the upload is refused (ITMS-91053). Apps cannot know what NSH calls. Reading the 0.6.0 runtime (`nm -u` on `runtime/ios/iphoneos/nsh-ios-app`) and `main`:

| Category | What calls it | Reason that fits |
|---|---|---|
| File timestamp | Rust std's `fs::metadata` / `symlink_metadata` / `File::metadata` / `fs::read` (`stat`, `lstat`, `fstat`, `fstatat` are imported); NSH's image disk cache ages files by mtime (`nsh-core/src/image/cache.rs`); the picker returns `last_modified` (`nsh-core/src/picker.rs`) | `C617.1` (files in the app's container); `3B52.1` for files people pick |
| System boot time | `mach_absolute_time` from wgpu-hal's Metal timer (linked when shaders are on); `nsh-platform-ios/src/synth.rs` in `dev` builds | `35F9.1` |
| User defaults | `NSUserDefaults.standardUserDefaults stringForKey:@"AppleTemperatureUnit"` (`nsh-platform-ios/src/surface.rs`; macOS `system.rs`) | **none**: `CA92.1` "does not permit reading information that was written by other apps or the system", and Settings writes this key to the global domain |
| Disk space, active keyboards | not found | |

Also exposed to app code, with a reason that depends on the app: JS `fs.stat`'s times (`nsh-core/src/runtime/fs.rs`).

## Proposal

1. Stop reading `AppleTemperatureUnit` from user defaults, and take the unit from the current locale instead (the locale's `mu` keyword, or what `NSMeasurementFormatter` chooses for `NSUnitTemperature`); then the user-defaults category goes away, unless NSH reads other defaults.
2. Have `nsh package --target ios` add NSH's own entries (file timestamp `C617.1`, system boot time `35F9.1`) to the app's privacy manifest, merged with the app's `ios.privacyManifest` by category with reasons joined, so apps declare only what they do themselves.
3. Until then, `packaging.md`'s "Privacy manifest" lists these categories, so apps can declare them.

Found while adding `ios.privacyManifest` (a pull request follows). Which of these do you want, and does (2) belong in the CLI or in a `PrivacyInfo.xcprivacy` the runtime ships?
