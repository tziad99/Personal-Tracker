use the link below to access the tracker and download from chrome as an app:
https://tziad99.github.io/Personal-Tracker/index.html

## Android app
`index.html` here is the single source for both the website and the Android app. Every push that changes it
(or anything in `android-app/`) triggers **Actions → Build Android app**, which builds the APK/AAB and publishes
them under **Releases**. Version name lives in `android-app/VERSION`; the version code is the build number.
Required repo secrets: `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`.
