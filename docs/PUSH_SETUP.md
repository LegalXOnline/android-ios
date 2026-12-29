# Android push setup (Firebase + EAS)

Push is what brings an order message, a lawyer's call or "Your lawyer has joined"
to a phone whose app is closed. The code is ready. It needs a Firebase project,
two files from it, and a new build. Until then the app builds and works without
push. Firebase Cloud Messaging is free.

**Never commit or paste in chat** either file below. Both are git-ignored.

| File | What it is | Where it goes |
|---|---|---|
| `google-services.json` | Tells the app which Firebase project it belongs to | EAS file variable, used at build time |
| Service account key (`...-firebase-adminsdk-....json`) | Lets Expo send pushes. A real secret | EAS credentials only |

## 1. Firebase

Use the same Firebase project as the lawyer app.

1. <https://console.firebase.google.com> -> Project settings -> General -> Add app -> Android.
2. Package name: `com.legalx.mobile`. It must match exactly. Leave SHA-1 empty.
3. Register app -> download `google-services.json`. Skip the page's other steps.
4. The service account key is per project, so the lawyer app's key is this app's key too.

## 2. Give EAS the app file

In this folder:

```powershell
npx eas-cli@latest env:create --environment preview --name GOOGLE_SERVICES_JSON --type file --visibility secret --value C:\path\to\google-services.json
```

Repeat with `--environment production` before a store build.

## 3. Give Expo the sending key

```powershell
npx eas-cli@latest credentials --platform android
```

preview -> Google Service Account -> Push Notifications (FCM V1) -> upload the key.

## 4. Build and check

```powershell
npx eas-cli@latest build --platform android --profile preview
```

Sign in, allow notifications, then have a lawyer send an order message with the
app open, in the background and closed. If only the closed app stays silent on a
Xiaomi, Oppo, Vivo or Realme phone, turn on Autostart for the app.
