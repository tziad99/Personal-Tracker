// Run once after `npx cap add android`, before `npx cap sync`.
// 1) Tells Android to download the ML Kit text-recognition model right after install.
// 2) Adds the CAMERA permission (live receipt scanning) as an optional hardware feature.
const fs = require('fs');
const path = require('path');

const manifestPath = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
if (!fs.existsSync(manifestPath)) {
  console.warn('[patch-manifest] AndroidManifest.xml not found — run "npx cap add android" first.');
  process.exit(0);
}
let xml = fs.readFileSync(manifestPath, 'utf-8');
let changed = false;

const metaTag = '<meta-data android:name="com.google.mlkit.vision.DEPENDENCIES" android:value="ocr" />';
if (!xml.includes('com.google.mlkit.vision.DEPENDENCIES') && xml.includes('</application>')) {
  xml = xml.replace('</application>', `        ${metaTag}\n    </application>`);
  changed = true;
}
if (!xml.includes('android.permission.CAMERA')) {
  xml = xml.replace('</manifest>', '    <uses-permission android:name="android.permission.CAMERA" />\n    <uses-feature android:name="android.hardware.camera" android:required="false" />\n</manifest>');
  changed = true;
}
if (changed) { fs.writeFileSync(manifestPath, xml); console.log('[patch-manifest] AndroidManifest.xml patched'); }
else console.log('[patch-manifest] Already patched — nothing to do.');
