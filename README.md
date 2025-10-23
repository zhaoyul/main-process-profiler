Electron 主进程性能剖析最小示例

一个可运行的 Electron 项目，聚焦“主进程 CPU Profiling”。支持交互式 DevTools、V8 统计分析器（--prof）与代码内编程化导出 `.cpuprofile`。

使用前请先执行 `npm install` 安装依赖。

使用方法
- 启动应用：`npm run start`
- 连接主进程 DevTools：`npm run start:inspect` 或 `npm run start:inspect-brk`
  - 在 Chrome/Edge 打开 `chrome://inspect`，在 Remote Target 中点击 `inspect` 连接主进程。
- UI 触发 CPU 阻塞与剖析：在窗口点击“阻塞主进程 CPU 2s”或“生成 1.5s CPU 剖析文件”。

编程化导出 .cpuprofile
- 方式一（UI 按钮）：点击“生成 1.5s CPU 剖析文件”，主进程将导出到 `profiles/*.cpuprofile`。
- 方式二（无 UI 批量）：`npm run profile:demo` 在启动时自动开始/停止剖析，导出 `profiles/startup-demo-*.cpuprofile`。
- 若缺少 `v8-profiler-next`，编程化导出会提示未安装，请先 `npm install`。

V8 统计分析器（低开销宏观分析）
- 启动：`npm run start:prof`
- 退出应用后生成 `isolate-*.log`
- 处理为可读报告：`npm run prof:process`（输出 `v8-processed.txt`）

文件结构
- `main.js`：注册 IPC `cpu:burn`（阻塞 CPU 演示）、`profile:cpu`（导出 `.cpuprofile`）；当 `PROFILE_MAIN=1` 时在启动时自动剖析一次。
- `preload.js`：通过 `contextBridge` 暴露 `burnCPU(ms)` 与 `profileCPU(ms, title)`。
- `renderer/index.html`：简单 UI 按钮演示。

简化的诊断流程
1) 用 `start:inspect` 连接 DevTools，录制 Performance，查看火焰图宽块与长任务。
2) 结合 Bottom-Up / Call Tree，定位 Self Time 高的函数。
3) 如有频繁 GC，切到 Memory 做快照对比。
4) 用 `start:prof` 长时运行摸底，再用 DevTools/编程化聚焦细节。

注意
- 主进程同步阻塞仅为演示；生产应把重任务放入 `worker_threads` 或原生模块。
- 无窗口环境运行 Electron 可能需要额外配置（如 xvfb）。

