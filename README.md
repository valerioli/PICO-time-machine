# PICO time machine · 旧日时光机

一款坐姿游玩的 WebXR 互动回忆相册。把照片放上桌面，进入上海石库门、慕田峪长城、布莱德湖或镰仓，带回四件信物，再前往 2048 年东京天台。

## 在 PICO 上玩

从 [Releases](../../releases) 下载完整 APK，通过设备的应用安装器或 `adb install -r PICO-time-machine-1.0.1.apk` 安装。在应用库打开 **PICO time machine**，如出现浏览器选择框，请选支持 WebXR 的 PICO 浏览器。点击「进入空间」并接受系统提示。用手捏住照片或用手柄扳机拾取照片，移到桌面托盘后松开。选择「2008 · 北京 · 慕田峪」可以直接玩长城。

APK 内含场景、对白和配乐。启动器在头显的回环地址提供文件，再打开浏览器中的常规游戏入口，支持离线游玩。系统通知中的「结束游戏」可以关闭本机素材服务。沉浸体验取决于设备浏览器提供的 WebXR 能力。

## 从源码构建

需要 Python 3、JDK 17 或更高、Android SDK Platform 36 和 Build Tools 36.0.0。设置 `JAVA_HOME`、`ANDROID_HOME`。将你有权使用的素材按 `media-files.json` 的相对路径放进 `media/`。复建这个版本时也可以从已发布 APK 的 `assets/game/` 按清单解出对应素材。保留 `web/` 下的程序文件。

使用 Android keystore，别名默认 `time-machine`。将密钥库密码传入环境变量 `PICO_SIGN_PASS`，然后运行：

```sh
python tools/build.py --media media --keystore /path/to/release.jks
```

输出为 `dist/PICO-time-machine-1.0.1.apk`。自行签名的包需要用同一密钥签名才能覆盖更新。

## 授权

本仓库项目代码使用 [MIT](LICENSE)。随附的 Three.js 代码使用其[上游 MIT 许可](web/THREE-LICENSE.txt)。发行 APK 内的美术、模型、照片、音频和视频随游戏成品分发，其授权独立于源码 MIT 许可。


双手模型来自 WebXR Input Profiles 的 generic-hand，随包离线提供。左右手分别由设备上报的 25 个关节驱动，在桌面和回忆场景中均可使用。[模型许可](web/hands/LICENSE.md)。
