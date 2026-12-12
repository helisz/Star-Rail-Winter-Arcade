# Star Rail Winter Arcade (Pixel Edition) - Antigravity Harness Rules

## 1. 核心技术栈与架构原则
- **技术栈**：Vite + TypeScript (Strict) + PixiJS v8 + Spine (`@esotericsoftware/spine-pixi-v8`) + React + Tailwind CSS + Zustand + nipplejs + Howler.js。
- **前后端分离**：PixiJS 负责底层 2.5D 像素动作战斗与世界空间飘字；React + Zustand + Tailwind CSS 负责所有屏幕覆盖层 UI（加载页、主菜单、大地图选关、整备、跃迁、HUD、弹窗）。
- **严禁引入纯 2D 物理引擎**（如 Matter.js / Box2D），所有位移、冲刺与跳跃均由自研 2.5D 坐标逻辑驱动。

## 2. 视口缩放、极端比例黑边与强制横屏铁律
- **全局等比缩放容器（Scale-to-Fit Stage）**：
  - 根容器 `#viewport` 为纯黑底色（`#000000`），内部居中挂载唯一舞台容器 `#game-stage`（基准高度 `540px`，标准 16:9 为 `960×540`）。
  - **禁止在 `#game-stage` 外部渲染任何游戏 UI**。PixiJS `<canvas>` 与 React UI 覆盖层必须同处于 `#game-stage` 内，并共享同一个 CSS `transform: scale(...)` 缩放系数，保证从手机屏到 4K 显示器的 UI 视觉占比完全一致。
- **宽高比区间限制（防穿帮）**：
  - 仅支持 `1.5`（介于 4:3 与 16:10 之间）至 `2.2`（介于 20:9 与 21:9 之间）的横屏比例（对应逻辑分辨率 `810×540` ~ `1188×540`，标准 16:9 为 `960×540`）。
  - 遇到 `21:9`（`2.33`）及更宽显示器，或 `4:3`（`1.33`）及更高屏幕时，锁定边界比例并在四周补充纯黑遮罩（Letterbox / Pillarbox），严禁拉伸变形或露出地图外穿帮区域。
- **强制横屏**：当 `innerHeight > innerWidth` 时强制弹出全屏黑底横屏提示遮罩 `#portrait-blocker`，并自动冻结 PixiJS 游戏主循环与输入响应；恢复横屏后自动解除。
- **锐利采样与像素化**：PixiJS 初始化前必须设置 `TextureSource.defaultOptions.scaleMode = 'nearest'`，禁用抗锯齿（`antialias: false`），开启 `roundPixels: true`，`<canvas>` 设置 `image-rendering: pixelated;`。
- **美术风格与原型策略**：《崩坏：星穹铁道》雅利洛-VI 现代赛博像素风（`#2B303A` 深蓝灰 + `#2A7B76` 青玉 + `#C9A66B` 鎏金），搭配 PixelFX 生成的像素刀光与受击火花序列帧。

## 3. 角色尺寸比例、2.5D 伪纵深与顶部防重叠 HUD 规范
- **角色画面占比（参考《龙之皇冠》开阔视野）**：标准人形角色（主角、小兵）视觉高度（从脚底影子到头顶）占舞台基准高度（`540px`）的 **`21% ~ 23%`**（约 `115px ~ 125px`），大型机甲 Boss（史瓦罗、可可利亚）占 **`32% ~ 38%`**（约 `175px ~ 205px`）。
- **垂直视差滚动与纵深移速**：场景逻辑总高度扩展至 `432px`，支持 `(cameraX, cameraY)` 双轴平滑跟随与三层视差；Y 轴移动速度锁定为 X 轴的 `0.45` 倍（空中 `0.32`、冲刺 `0.28`）。
- **顶部 HUD 三段式防重叠结构**：
  - 战斗界面顶部采用严格的 `Grid / Flex` 三列隔离布局（安全边距 `padding: 12px 16px`，列间距 `>= 16px`）：
    1. **左列（Player Status，约 28%）**：主角头像 + 血条（带扣血缓冲条）+ 终结技能量条 + 下方待命队友小头像。
    2. **中列（Boss Bar / Wave Info，约 40%）**：Boss 战时固定在**顶部正中央**显示 Boss 名称、多管血条（`HP xN`）与白色韧性条，严禁放在画面底部遮挡角色走位；非 Boss 战时显示当前波次进度与 `GO ➔` 提示。
    3. **右列（SP & System，约 26%）**：5 颗菱形战技点（SP）、连击数（`HITS`）与暂停/设置按钮。
- **三轴坐标**：所有地面与空中实体维护 `worldX`（水平）、`worldY`（地面纵深）、`worldZ`（离地跳跃高度，`>= 0`）。
- **渲染公式**：`screenX = Math.round(worldX)`，`screenY = Math.round(worldY - worldZ)`。
- **独立影子**：地面半透明像素椭圆影子固定渲染在 `(worldX, worldY)`，不随 `worldZ` 高度变化。
- **遮挡与透视**：主舞台开启 `sortableChildren = true`，每帧设置 `entity.zIndex = entity.worldY`；角色随 `worldY` 应用轻微近大远小缩放（`0.90` ~ `1.05`）。
- **场景拼接与行走区**：横版背景由多段无缝拼接图组成。角色可行走纵深限制在 `worldY ∈ [248, 376]`（基于内部 `432px` 扩展地图高度，`360p` 视口随 `cameraY` 垂直平滑滚动）。

## 4. 3 人小队切换、骨骼换皮与 PixelFX 打击感规范
- **3 人小队切换机制（类《绝区零》）**：
  - 每次出战编入 3 名角色，各自维护独立的 `HP` 与 `Energy`（上限 `100`），仅 `SP`（上限 `5`）全队共享。
  - **后台待命规则**：后台存活角色每秒缓慢回复 `1.5%` 最大生命值；全队获取终结技能量时，后台角色按 `50%` 比例获得。
  - 严禁战斗中切换武器改变普攻模组；每名角色绑定专属武器动作模组，仅战前更换光锥时通过 Spine 插槽 `weapon_slot` 替换武器外观贴图与 `vfxKey`。
- **打击感三件套**：
  1. **事件帧判定**：仅当动画触发自定义事件 `hit_frame` 时激活攻击判定框，且要求纵深差 `Math.abs(attacker.worldY - target.worldY) < 16`（`360p` 基准下）。
  2. **PixelFX 特效**：命中瞬间在交点处从对象池取出对应颜色的 PixelFX 像素刀光/电火花 `AnimatedSprite`，使用 `blendMode = 'add'` 播放。
  3. **顿帧与微震**：命中瞬间触发 `65ms` 顿帧（Hitstop），暴击或大招触发 `4 帧` 像素级镜头微震。
- **分层时间缩放**：必须将 `worldTimeScale`（用于 `65ms` 顿帧及终结技全屏时停特写）与 `isSystemPaused`（弹窗冻结）解耦，确保大招时停特写期间施法者与特效可正常演出。
- **对象池要求**：所有伤害飘字、PixelFX 特效、掉落物与敌兵实例必须使用对象池（Object Pool）复用，禁止战斗中频繁销毁重建引发 GC 卡顿。

## 5. 双端输入与移动端防误触规范
- **统一抽象**：业务代码禁止直接监听 `keydown` 或 `touchstart`，必须统一读取 `InputManager` 输出的归一化向量 `(moveX, moveY)` 与动作信号：`ATTACK`、`JUMP`、`SKILL`、`ULTIMATE`、`DASH`、`GUARD`、`SWITCH_PREV`、`SWITCH_NEXT`。
- **PC 端**：支持 `WASD` / 方向键移动，`J` 普攻、`K` 跳跃、`L` 战技（配合 `W/S` 触发战技 1/2）、`Shift`/`Space` 冲刺、`U` 防御/精准弹反、`R` 终结技、`Q/E` 切换上/下一名角色。
- **移动端**：
  - 全局根容器必须设置 `touch-action: none; user-select: none; -webkit-touch-callout: none;` 禁用浏览器下拉刷新、缩放与长按菜单。
  - 左半屏挂载 `nipplejs`（`mode: 'dynamic'`, `threshold: 0.15`, `multitouch: true`），左右两侧遵循对称安全边距防圆角/刘海遮挡与侧滑误触。
  - 右半屏精简放置 **5 个核心赛博像素按钮**：【普攻】、【跳跃】、【战技】、【冲刺】、【防御/弹反】；左上角点击待命队友头像切换角色，能量满时点击头像直接触发切人即刻释放终结技。

## 6. UI 状态机与页面流转规范（Zustand + React）
- 全局 UI 状态统一由 `src/store/useGameUIStore.ts` 管理，严禁使用 URL 路由跳转：
  - **主场景状态 (`screen`)**：
    - `BOOT`：资源预加载页（进度条加载图集、Spine 骨骼与 Howler 音效）。
    - `TITLE`：主页面（星穹列车雪原营地动态背景 + 开始征战 / 武器库整备 / 光锥跃迁 / DEV 入口）。
    - `STAGE_MAP`：贝洛伯格雪原路线大地图选关页（查看波次与 Boss 情报、编排 3 人小队与战前道具、选择出战）。
    - `ARMORY`：角色与光锥/遗器整备页。
    - `GACHA`：星琼光锥跃迁抽卡页。
    - `BATTLE`：战斗主界面（左上角主控与 2 名后台队友独立 HP/能量头像、顶部共享 SP 与波次、左侧连击数、底部 Boss 多管血条与韧性条）。
  - **叠加弹窗状态 (`modal`)**：
    - `NONE` | `PAUSE`（暂停菜单）| `VICTORY`（通关评分 S/A/B 结算页）| `DEFEAT`（战败重来/复活页）| `DEV_TOOLS`（`?dev=1` 调试面板）。
  - **自动冻结联动**：只要 `modal !== 'NONE'`，PixiJS 主循环必须自动暂停（`isSystemPaused = true`），关闭弹窗后恢复。

## 7. 音频规范（Howler.js）
- 所有 BGM（雅利洛-VI 雪原推进电子交响、史瓦罗/可可利亚 Boss 战变奏曲）与 SFX（挥空、命中金属、电弧爆裂、精准弹反清脆叮声、UI 像素点击音）通过 `AudioManager` 统一管理。
- 必须在用户首次点击屏幕（如点击 `TITLE` 页面的“开始征战”）时解锁 Web Audio 上下文，并提供全局静音开关。

## 8. Agent 自动化验证契约（Verification Loop）
- 在 `window.__GAME_DEBUG__` 暴露只读调试对象：`{ screen, modal, playerPos, currentCharacter, activeSquad, sp, energy, waveIndex, fps, activeEnemies }`。
- 每次完成代码修改后，必须通过内置浏览器执行自检：
  1. 启动 `npm run dev`，确认无控制台报错及跨域/资源 404。
  2. 验证从 `BOOT -> TITLE -> STAGE_MAP -> BATTLE` 完整状态流转，并测试打开 `PAUSE` 弹窗时游戏画面逻辑冻结。
  3. 验证在 `BATTLE` 中按 `W` 键移动时 `worldY` 不会越过护栏上边界，按 `Q/E` 可切换小队角色且独立 HP/能量正确保持，触发 `Shift` 冲刺与 `U` 防御/弹反状态正常。
