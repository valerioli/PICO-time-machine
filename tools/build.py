"""Build and sign the offline Android APK with JDK 17 and Android SDK 36."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import zipfile
import hashlib

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--media", type=Path, default=ROOT / "media")
parser.add_argument("--media-map", type=Path, help="Optional JSON mapping game asset names to local files")
parser.add_argument("--keystore", type=Path, required=True)
parser.add_argument("--alias", default="time-machine")
parser.add_argument("--openxr", type=Path,required=True,help="Khronos Android OpenXR loader 1.1.53 AAR")
args = parser.parse_args()
sdk = Path(os.environ["ANDROID_HOME"])
jdk = Path(os.environ["JAVA_HOME"]) / "bin"
tools = sdk / "build-tools" / "36.0.0"
platform = sdk / "platforms/android-36/android.jar"
build = ROOT / ".build/android"
classes = build / "classes"
dex = build / "dex"
dist = ROOT / "dist"
for directory in (classes, dex, dist):
    directory.mkdir(parents=True, exist_ok=True)

def run(*parts):
    subprocess.run([str(part) for part in parts], check=True)

files = json.loads((ROOT / "media-files.json").read_text(encoding="utf-8-sig"))
mapping = json.loads(args.media_map.read_text(encoding="utf-8-sig")) if args.media_map else {}
assets = {name: Path(mapping[name]) if name in mapping else args.media / name for name in files}
for name, src in assets.items():
    if not src.is_file():
        raise SystemExit(f"Missing media asset: {name}")
if not os.environ.get("PICO_SIGN_PASS"):
    raise SystemExit("Set PICO_SIGN_PASS to the keystore password")
unsigned = build / "game-unsigned.apk"
aligned = build / "game-aligned.apk"
output = dist / "PICO-time-machine-1.1.0.apk"
native = build / "openxr"
native.mkdir(exist_ok=True)
if hashlib.sha256(args.openxr.read_bytes()).hexdigest() != "8495a9cb5f792d53effbee25825557227dee2192f15455fbd2214037d0d3b97c":
    raise SystemExit("Unexpected OpenXR 1.1.53 AAR checksum")
with zipfile.ZipFile(args.openxr) as aar:
    for entry in aar.namelist():
        if entry.startswith("prefab/modules/headers/include/openxr/") or entry=="jni/arm64-v8a/libopenxr_loader.so":
            aar.extract(entry,native)
loader=native / "jni/arm64-v8a/libopenxr_loader.so"
compiler=Path(os.environ["ANDROID_NDK_HOME"]) / "toolchains/llvm/prebuilt/windows-x86_64/bin/aarch64-linux-android29-clang++.cmd"
run(compiler,"-std=c++17","-shared","-fPIC","-O2","-static-libstdc++","-I",native/"prefab/modules/headers/include",
    ROOT/"android/native/time_machine.cpp",loader,"-landroid","-llog","-lEGL","-lGLESv3","-Wl,-z,max-page-size=16384","-o",native/"libtime_machine.so")
resources=build/"resources.zip"
run(tools/"aapt2","compile","--dir",ROOT/"android/res","-o",resources)
run(tools / "aapt2", "link", "-o", unsigned, "-I", platform, "--manifest", ROOT / "android/AndroidManifest.xml",resources)
run(jdk / "javac", "-encoding", "UTF-8", "--release", "8", "-classpath", platform, "-d", classes,
    *sorted((ROOT / "android").glob("*.java")))
run(jdk / "java", "-cp", tools / "lib/d8.jar", "com.android.tools.r8.D8", "--min-api", "29", "--lib", platform,
    "--output", dex, *sorted(classes.rglob("*.class")))
with zipfile.ZipFile(unsigned, "a", allowZip64=False) as package:
    package.write(dex / "classes.dex", "classes.dex")
    for so in [native/"libtime_machine.so",loader]:
        package.write(so,"lib/arm64-v8a/"+so.name,zipfile.ZIP_DEFLATED)
    for src in sorted((ROOT / "web").rglob("*")):
        if src.is_file():
            package.write(src, "assets/game/" + src.relative_to(ROOT / "web").as_posix(),zipfile.ZIP_DEFLATED)
    for name, src in assets.items():
        package.write(src, "assets/game/" + name, zipfile.ZIP_STORED)
run(tools / "zipalign", "-f", "4", unsigned, aligned)
signer = [jdk / "java", "-jar", tools / "lib/apksigner.jar"]
run(*signer, "sign", "--ks", args.keystore, "--ks-key-alias", args.alias, "--ks-pass", "env:PICO_SIGN_PASS",
    "--out", output, aligned)
run(*signer, "verify", "--verbose", output)
print(output)

