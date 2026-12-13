# YuKeTang Course Player

在本机连接已登录的 Microsoft Edge，通过 Playwright 操作雨课堂视频播放器。支持视频队列、播放器原生 2 倍速菜单、完成后切课和本地进度记录。默认跳过讨论和考试。

当前为 Windows 实验版本，使用雨课堂桌面网页的特定 DOM；网页更新可能需要调整选择器。自动播放不等于课程总完成度 100%，讨论、作业和考试可能单独计分。请在平台允许的范围内使用。

## 一键部署与启动 Prompt

把以下整段复制给有本机终端操作能力的 Codex 等编程助手。替换课程地址后即可使用：

```text
请在我的 Windows 电脑上部署并启动 https://github.com/ToFour/yuketang-course-player。

课程视频地址：<粘贴我自己的雨课堂视频页地址>

请实际执行，而不只是给操作教程：
1. 检查 Git、Node.js 22+ 和 npm，缺少时说明缺失项；不要静默修改系统安全设置。
2. 克隆仓库到独立工作目录；如已存在则先检查本地修改，不要覆盖我的文件。
3. 阅读 README 和源码，运行 npm install、npm run check 和 npm test。仅安装 package.json 声明的依赖，不需要下载 Chromium，使用现有 Edge。
4. 在 Edge 保留我已登录的课程页面。设置进程环境变量 COURSE_URL 为上面的地址。若 Edge 配置目录不在默认位置，设置 EDGE_USER_DATA_DIR。
5. 检查 DevToolsActivePort 是否存在。若未启用调试，指导我在 edge://inspect/#remote-debugging 手动启用；授权弹窗由我确认。不要索取密码、复制 Cookie 或关闭浏览器安全保护。
6. 运行 npm start 并保持这个进程。复用连接，不要反复运行独立检查程序导致重复授权。
7. 实测菜单显示 2.00X，并比较两次 currentTime 与实际时间差，确认约 2 倍速；只读观察，不拖动进度条或调用进度接口。再验证一次自然播放结束后的切课。
8. 遇到异常先读取 progress.jsonl，区分倍速菜单失败、暂停、加载失败和断窗。不要把属性值为 2 当作倍速成功；不要声称未验证的完成状态。
9. 只处理视频，不提交讨论、作业或考试。停止时发送 {"action":"stop"}；退出时发送 {"action":"exit"}。仅对真实运行的任务持续跟进。
```

这段 Prompt 是部署指令模板，仍需本机依赖、登录会话以及用户确认浏览器授权；不是无需授权的远程服务。

## 手动启动

```powershell
git clone https://github.com/ToFour/yuketang-course-player.git
cd yuketang-course-player
npm install
npm run check
npm test
$env:COURSE_URL = 'https://你的学校.yuketang.cn/ai-workspace/lms-graph/课程ID/video/视频ID'
npm start
```

启动前在 Edge 打开课程视频页，在 `edge://inspect/#remote-debugging` 手动开启远程调试，并核对本次连接的授权弹窗。远程调试可读取并操作浏览器，请仅允许可信的本地程序，使用结束后关闭开关。非默认配置目录可设置 `$env:EDGE_USER_DATA_DIR`，指向包含 DevToolsActivePort 的 User Data 目录。

## 命令与文件

程序运行时在标准输入发送一行 JSON：

| 命令 | 行为 |
| --- | --- |
| `{"action":"stop"}` | 停止派发队列，保留连接；当前视频可能继续播放 |
| `{"action":"inspect"}` | 读取当前课程目录及视频状态 |
| `{"action":"probe"}` | 尝试原生菜单二倍速，返回菜单值与实际属性 |
| `{"action":"exit"}` | 断开连接；不关闭用户浏览器 |

`connect.cjs` 负责本机连接，`controls.cjs` 操作播放器菜单，`runner.cjs` 管理队列。`progress.jsonl` 只在本地产生，已被 Git 忽略；它可能含课程标题、地址和进度，不要公开上传。不要提交浏览器配置、Cookie、授权标识或账号信息。本仓库不包含课程视频和网站第三方脚本。

## 故障与限制

- **反复要求允许**：每次建立新连接都可能触发浏览器授权。保留一个 runner 进程；controls.cjs 可热更新，不必为修复控制逻辑重连。
- **菜单显示 1.00X**：不能直接修改 video.playbackRate，播放器会重置。控制器使用菜单的移入、移动和点击事件。连续失败时先继续当前速度，后续轮询重试。
- **切课停了**：查看最后一个 worker-error 或 needs-attention。当前版对断窗、登录过期和页面结构变化仍会停止受影响的工作线程，需要恢复页面后重启队列；不保证无人值守。
- **多个窗口**：会尝试分配不同视频，但平台是否接受并行进度需要自行验证。建议先使用单个课程窗口，避免多个控制器同时操作同一页。
- **完成判据**：视频自然结束且页面显示“已完成”才切下一条。平台目录标记可能提前出现，不应当作已经完整播放的证明。启动时已标记完成的视频默认跳过。

## 验证

`npm test` 用本地模拟播放器验证菜单事件序列、菜单失败回退及倍速状态。不访问课程账号。真实网页已观察到约 10 秒推进 20 秒，但仍须在每台机器及平台更新后重新实测。
