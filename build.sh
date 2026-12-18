#!/bin/bash
# Baut download/reelzept.apk. Braucht unter Ubuntu 24.04:
#   apt install openjdk-21-jdk-headless aapt apksigner zipalign dalvik-exchange libandroid-23-java nodejs
# Aufruf: KEYSTORE=pfad/reelzept.p12 KEYPASS=... ./build.sh
set -euo pipefail
cd "$(dirname "$0")"
VERSION_NAME=$(sed -n 1p VERSION); VERSION_CODE=$(sed -n 2p VERSION); NOTES=$(sed -n '3,$p' VERSION)
: "${KEYSTORE:?KEYSTORE fehlt}" "${KEYPASS:?KEYPASS fehlt}"
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
node test/parser.test.js
rm -rf build && mkdir -p build/classes download
javac -nowarn -source 8 -target 8 -bootclasspath $JAR -encoding UTF-8 -d build/classes app/java/de/vaitage/reelzept/*.java
dalvik-exchange --dex --min-sdk-version=26 --output=build/classes.dex build/classes
aapt package -f -M app/AndroidManifest.xml -S app/res -A app/assets -I $JAR -0 arsc \
  --min-sdk-version 26 --target-sdk-version 34 --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" -F build/raw.apk
(cd build && zip -q -X raw.apk classes.dex)
zipalign -f -p 4 build/raw.apk build/aligned.apk
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --min-sdk-version 26 --out download/reelzept.apk build/aligned.apk
rm -f download/*.idsig
apksigner verify --min-sdk-version 26 download/reelzept.apk
SHA=$(sha256sum download/reelzept.apk | cut -d' ' -f1)
VN="$VERSION_NAME" VC="$VERSION_CODE" N="$NOTES" S="$SHA" node -e 'const e=process.env;require("fs").writeFileSync("download/version.json",JSON.stringify({versionCode:+e.VC,versionName:e.VN,notes:e.N.trim(),sha256:e.S,size:require("fs").statSync("download/reelzept.apk").size},null,2)+"\n")'
echo "Fertig: Version $VERSION_NAME"
