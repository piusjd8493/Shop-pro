#!/usr/bin/env bash
# Alerts while Tanza is in the background: notification permission, a small "keep running" service,
# and the white status-bar icon used by Tanza's alerts. Run after "npx cap add android".
set -e
M=android/app/src/main/AndroidManifest.xml
sed -i 's#<uses-permission android:name="android.permission.INTERNET" />#<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />\n    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE" />\n    <uses-permission android:name="android.permission.WAKE_LOCK" />\n    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />#' "$M"
sed -i 's#</application>#    <receiver android:name="io.capawesome.capacitorjs.plugins.foregroundservice.NotificationActionBroadcastReceiver" />\n        <service android:name="io.capawesome.capacitorjs.plugins.foregroundservice.AndroidForegroundService" android:foregroundServiceType="specialUse" android:exported="false">\n            <property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE" android:value="Keeps the shop app connected so the owner and workers get alerts for new sales, chat messages and calls." />\n        </service>\n    </application>#' "$M"
# background check plugin: its JavaScript engine is a local .aar, which a library module may not bundle.
# Compile the plugin against it and put the .aar into the app itself instead.
BR=node_modules/@capacitor/background-runner/android/build.gradle
if [ -f "$BR" ]; then
  sed -i "s#implementation files('src/main/libs/android-js-engine-release.aar')#compileOnly files('src/main/libs/android-js-engine-release.aar')#" "$BR"
  grep -q "android-js-engine-release.aar" android/app/build.gradle || sed -i "0,/^dependencies {/s##dependencies {\n    implementation files('../../node_modules/@capacitor/background-runner/android/src/main/libs/android-js-engine-release.aar')#" android/app/build.gradle
  echo "Background check plugin set up"
fi
# tapping a background-check alert opens Tanza
sed -i '0,/<intent-filter>/s#<intent-filter>#<intent-filter>\n                <action android:name=".NOTIFICATION_CLICKED" />\n                <category android:name="android.intent.category.DEFAULT" />\n            </intent-filter>\n            <intent-filter>#' "$M"
D=android/app/src/main/res/drawable
mkdir -p "$D"
cat > "$D/ic_stat_tanza.xml" <<'XML'
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
  <path android:fillColor="#FFFFFFFF" android:pathData="M7,7V6a5,5 0 0,1 10,0v1h3l-1,14H5L4,7H7zM9,7h6V6a3,3 0 0,0 -6,0V7zM8.5,11.5h7v2h-2.5v5h-2v-5H8.5V11.5z"/>
</vector>
XML
grep -c "AndroidForegroundService" "$M" >/dev/null && echo "Android alerts set up"

# Instant push alerts (Firebase Cloud Messaging). Only when resources/google-services.json is in the repo:
# the file goes into the Android app, and push.json tells the app it may turn push on.
WEB="${1:-www}"
if [ -s resources/google-services.json ]; then
  cp resources/google-services.json android/app/google-services.json
  printf '%s' '{"on":true}' > "$WEB/push.json"
  sed -i 's#</application>#    <meta-data android:name="com.google.firebase.messaging.default_notification_icon" android:resource="@drawable/ic_stat_tanza" />\n        <meta-data android:name="com.google.firebase.messaging.default_notification_color" android:resource="@android:color/holo_orange_dark" />\n        <meta-data android:name="com.google.firebase.messaging.default_notification_channel_id" android:value="tanza-sound" />\n    </application>#' "$M"
  echo "Push alerts set up"
else
  rm -f "$WEB/push.json"
  echo "No resources/google-services.json yet: push alerts are off in this build"
fi
