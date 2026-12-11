#!/usr/bin/env bash
# Alerts while Tanza is in the background: notification permission, a small "keep running" service,
# and the white status-bar icon used by Tanza's alerts. Run after "npx cap add android".
set -e
M=android/app/src/main/AndroidManifest.xml
sed -i 's#<uses-permission android:name="android.permission.INTERNET" />#<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />\n    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE" />\n    <uses-permission android:name="android.permission.WAKE_LOCK" />\n    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />#' "$M"
sed -i 's#</application>#    <receiver android:name="io.capawesome.capacitorjs.plugins.foregroundservice.NotificationActionBroadcastReceiver" />\n        <service android:name="io.capawesome.capacitorjs.plugins.foregroundservice.AndroidForegroundService" android:foregroundServiceType="specialUse" android:exported="false">\n            <property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE" android:value="Keeps the shop app connected so the owner and workers get alerts for new sales, chat messages and calls." />\n        </service>\n    </application>#' "$M"
D=android/app/src/main/res/drawable
mkdir -p "$D"
cat > "$D/ic_stat_tanza.xml" <<'XML'
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
  <path android:fillColor="#FFFFFFFF" android:pathData="M7,7V6a5,5 0 0,1 10,0v1h3l-1,14H5L4,7H7zM9,7h6V6a3,3 0 0,0 -6,0V7zM8.5,11.5h7v2h-2.5v5h-2v-5H8.5V11.5z"/>
</vector>
XML
grep -c "AndroidForegroundService" "$M" >/dev/null && echo "Android alerts set up"
