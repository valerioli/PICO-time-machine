# 旧日时光机 · PICO time machine

【PICO Space Program 参赛作品】

在透视书桌上捏起一张照片，把它放进托盘。上海石库门、慕田峪、布莱德湖和镰仓的回忆可以任意顺序进入。每次回到书桌，都会多一件信物。相机记录按下快门那一刻的红挂绳，照片也会随你去往后面的故事。

这是面向 PICO Space Pro 的坐姿沉浸内容。程序使用 Android 原生 OpenXR 会话，在本机加载画面、对白与配乐。书桌使用透视，回忆场景独立绘制双眼。捏合照片、拨动相机上片杆、张手向下按快门均通过手部追踪完成。眼动不可用时以头部朝向指示。

## 试玩

在 [Releases](https://github.com/valerioli/PICO-time-machine/releases/tag/v1.1.0) 下载 `PICO-time-machine-1.1.0.apk`。Android 应用包名为 `app.questant.picotimemachine`，内部版本 22。新版支持更缓慢的连续按压。用手指沿按钮法线按到底，松开后再继续。不同版本的最后一次设备验证范围见 Release 说明。

## 从源码构建

需要 Python 3、JDK 17 或更高、Android SDK Platform 36、Build Tools 36.0.0、NDK 和 Khronos Android OpenXR Loader 1.1.53 AAR。设置 `JAVA_HOME`、`ANDROID_HOME` 和 `ANDROID_NDK_HOME`。

本仓库含 Android、OpenXR 原生桥、网页渲染代码、手部模型和启动图标。Vibe Lab 的 Android 工程同时包含程序运行必需的 96 件媒体和两个 arm64 库。Gradle 9.3.1 使用 Android SDK 36，运行 gradle :app:assembleRelease 可生成供平台签名的未签名包。原生桥源码在 android/native，独立签名和重新编译原生库可用下述 Python 流程。可把 app/src/main/assets/game 用作 --media 参数，或将自有授权的素材按 `media-files.json` 放入 `media/`。使用发行包复核本版时，按该清单从 APK 内的 `assets/game/` 解出媒体到 `media/`，保留目录层级。`media-sha256.json` 可用于校验 96 个媒体文件。无需用 APK 覆盖 `web/`。

使用你自己的 Android 密钥库。别名默认 `time-machine`，签名密码通过子进程环境变量 `PICO_SIGN_PASS` 提供。构建前清空本地构建目录中的过期编译产物。

```sh
python tools/build.py --openxr /path/to/openxr_loader_for_android-1.1.53.aar --media media --keystore /path/to/release.jks
```

输出文件为 `dist/PICO-time-machine-1.1.0.apk`。覆盖安装要求相同签名。

## 许可与鸣谢

源码许可见 [LICENSE](LICENSE)。Three.js 使用 [MIT 许可](web/THREE-LICENSE.txt)。双手模型来自 WebXR Input Profiles 的 generic-hand，见[模型许可](web/hands/LICENSE.md)。发行包内的照片、图标、音视频及其他美术素材授权独立于源码许可。

公开构建位于独立分支 ibelab-1.1.0。Three.js 轨道名保留字符常量改用等值的 String.raw 字面量，以避免被识别为本机目录。该处不改变运行值。GitHub Release 提供的是原签名包。
