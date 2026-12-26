# Carat Cove on iPhone

The app is a [Capacitor](https://capacitorjs.com) shell: the built game is copied into it and served from inside the app, so it needs no connection except for cloud saves and visits. The website is separate and doesn't use any of this.

- iPhone only, landscape both ways round, iOS 16.2 or later
- Page zoom, scrolling and bounce are off, and the music plays with the silent switch on
- Saves stay on the phone. Save to cloud and Load from cloud move an island between the phone and the website
- Google login opens in Apple's own login sheet and comes back through the backend's `/app-login` address, which redirects to `caratcove://login`

## Run it

Needs Node 24 and Xcode.

```bash
npm install
npm run ios
open ios/App/App.xcodeproj
```

Run `npm run ios` again after changing the game.

## Put it on TestFlight

These need the Apple account holder. Don't commit a team ID, key or profile: this repository is public.

1. At developer.apple.com, under Identifiers, register the App ID `com.kimchankwon.caratcove`. To use another one, change `appId` in `capacitor.config.json` and `PRODUCT_BUNDLE_IDENTIFIER` in `ios/App/App.xcodeproj` first. It can't change after the first upload.
2. At appstoreconnect.apple.com, choose Apps, then New App: platform iOS, name `Carat Cove` (if taken, any free name works), language English, that bundle ID, SKU `caratcove-ios`.
3. Run `npm run ios` with `VITE_CONVEX_URL` set to the live backend, open the project in Xcode, choose the App target, then Signing & Capabilities, tick automatic signing and pick the team. Leave that change out of git.
4. Choose Any iOS Device, then Product, Archive, then Distribute App, App Store Connect, Upload.
5. When the build has processed, open TestFlight in App Store Connect and add testers to an internal group.

Internal testers need no App Review. External testing and the App Store do, and Apple then asks for Sign in with Apple next to Google login (guideline 4.8), which this app doesn't have.

For later uploads, raise the Build number of the App target before archiving.
