# PRJ008 Admin for iOS

Native SwiftUI client for the cleaning-shift and weekly-payroll features in the
PRJ008 Admin Console. It connects to the same production FastAPI service and
therefore reads and writes the same database as the web app.

## Requirements

- macOS with Xcode 15 or newer
- iOS 17 or newer simulator/device
- Existing Admin Console credentials

## Run

1. Open `PRJ008Admin.xcodeproj` in Xcode.
2. Select the `PRJ008Admin` scheme and an iPhone simulator.
3. Press **Run**.
4. Sign in with the existing Admin Console account.

The production API URL is defined in `Core/APIClient.swift`. The app stores the
short-lived bearer token in the iOS Keychain and does not store the password.

## Regenerate the project (optional)

The committed Xcode project is ready to open. If source files are added later,
install [XcodeGen](https://github.com/yonaskolb/XcodeGen) and run:

```bash
cd apps/ios-admin
xcodegen generate
```

## Included MVP

- Admin login, session restore, logout, and pull-to-refresh
- `Kỳ lương` and `Lịch sử ca` native tabs
- Summary metrics with configurable tax reserve (`@AppStorage`)
- Six-week compact payroll list with status filters and show-more behavior
- Create, edit, search, sort, filter, and delete shifts
- Create, edit, and reverse weekly payment confirmations
- Monday–Sunday grouping and exact/under/over payment detection
- Unit tests for week boundaries, inherited status, and attention ordering

## Distribution

Before installing on a physical device or uploading to TestFlight, choose your
Apple Developer team under **Signing & Capabilities** and add production app
icons in `Resources/Assets.xcassets`.
