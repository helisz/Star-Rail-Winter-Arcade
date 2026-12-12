# Star Rail Winter Arcade (Pixel Edition) - Antigravity Harness Rules

## 1. 核心技术栈与架构原则
- **技术栈**：Vite + TypeScript (Strict) + PixiJS v8 + Spine/DragonBones + React + Tailwind CSS + Zustand + nipplejs + Howler.js。
- **前后端分离**：PixiJS 负责底层 2.5D 像素动作战斗与世界空间飘字；React + Zustand + Tailwind CSS 负责所有屏幕覆盖层 UI（加载页、主菜单、大地图选关、HUD、暂停、结算）。
- **严禁引入纯 2D 物理引擎**（如 Matter.js / Box2D），所有位移与跳跃均由自研 2.5D 坐标逻辑驱动。

## 2. 像素风格渲染铁律（Pixel-Art Rendering Rules）
- **逻辑分辨率**：内部基准设计分辨率锁定为 **`640 × 360`**（16:9 像素宽屏，完美整除 1280×720 与 1920×1080）。
- **锐利采样**：PixiJS 初始化前必须设置 `TextureSource.defaultOptions.scaleMode = 'nearest'`，禁用抗锯齿（`antialias: false`），并开启 `roundPixels: true` 防止亚像素抖动。
- **CSS 像素化**：`<canvas>` 与像素图标必须设置 `image-rendering: pixelated;`。
- **美术风格**：现代赛博朋克像素风（HD-2D / 霓虹光影 + 三国机甲武将），搭配 PixelFX 生成的像素刀光与受击火花序列帧。

## 3. 2.5D 伪纵深坐标系与场景拼接规范
- **三轴坐标**：所有地面与空中实体维护 `worldX`（水平）、`worldY`（地面纵深）、`worldZ`（离地跳跃高度，`>= 0`）。
- **渲染公式**：`screenX = Math.round(worldX)`，`screenY = Math.round(worldY - worldZ)`。
- **独立影子**：地面半透明像素椭圆影子固定渲染在 `(worldX, worldY)`，不随 `worldZ` 高度变化。
- **遮挡与透视**：主舞台开启 `sortableChildren = true`，每帧设置 `entity.zIndex = entity.worldY`；角色随 `worldY` 应用轻微近大远小缩放（`0.90` ~ `1.05`）。
- **场景拼接与行走区**：横版背景由 `640 × 360`（或等比例缩放）的左、中、右无缝拼接图组成。画面从上往下 `65%~68%` 处为水平护栏边界，角色可行走纵深严格限制在 `worldY ∈ [240, 345]`（基于 360p 基准分辨率）。

## 4. 武器换装、骨骼动画与 PixelFX 打击感规范
- **单套骨骼多武器**：严禁为不同武器生成独立的角色整图序列帧。切换武器时，通过代码替换骨骼插槽 `weapon_slot` 的附件贴图（Texture Region），并同步更新武器的 `attackRange`、`damage` 与 `vfxKey`。
- **打击感三件套**：
  1. **事件帧判定**：仅当骨骼动画触发自定义事件 `hit_frame` 时激活攻击判定框，且要求纵深差 `Math.abs(attacker.worldY - target.worldY) < 14`（360p 基准下）。
  2. **PixelFX 特效**：命中瞬间在交点处从对象池取出对应颜色的 PixelFX 像素刀光/电火花 `AnimatedSprite`，使用 `blendMode = 'add'` 播放。
  3. **顿帧与微震**：命中瞬间触发 `70ms` 顿帧（受击与攻击双方 `timeScale = 0`），暴击或大招触发 `4 帧` 像素级镜头微震。
- **对象池要求**：所有伤害飘字、PixelFX 特效、掉落物与敌兵实例必须使用对象池（Object Pool）复用，禁止战斗中频繁销毁重建引发 GC 卡顿。

## 5. 双端输入与移动端防误触规范
- **统一抽象**：业务代码禁止直接监听 `keydown` 或 `touchstart`，必须统一读取 `InputManager` 输出的归一化向量 `(moveX, moveY)` 与动作信号（`ATTACK`、`JUMP`、`SKILL`、`SWITCH_WEAPON`）。
- **PC 端**：支持 `WASD` / 方向键移动，`J` 攻击、`K` 跳跃、`L` 必杀、`Q/E` 切换武器。
- **移动端**：
  - 全局根容器必须设置 `touch-action: none; user-select: none; -webkit-touch-callout: none;` 禁用浏览器下拉刷新、缩放与长按菜单。
  - 左半屏挂载 `nipplejs`（`mode: 'dynamic'`, `threshold: 0.15`, `multitouch: true`），左侧边缘留出 `20px` 安全边距防全面屏侧滑返回。
  - 右半屏放置赛博像素风格的攻击、跳跃、大招与切武器虚拟按钮。

## 6. UI 状态机与页面流转规范（Zustand + React）
- 全局 UI 状态统一由 `src/store/useGameUIStore.ts` 管理，严禁使用 URL 路由跳转：
  - **主场景状态 (`screen`)**：
    - `BOOT`：资源预加载页（进度条加载图集、骨骼与 Howler 音效）。
    - `TITLE`：主页面（动态雨夜虎牢关背景 + 开始游戏 / 武器库 / 设置）。
    - `STAGE_MAP`：赛博三国大地图选关页（点击据点节点查看关卡与 Boss 情报，选择出战）。
    - `BATTLE`：战斗主界面（顶部角色血条/能量槽、左侧连击计数器、底部 Boss 多管血条）。
  - **叠加弹窗状态 (`modal`)**：
    - `NONE` | `PAUSE`（暂停菜单）| `ARMORY`（武器替换与技能配置）| `VICTORY`（通关评分 S/A/B 结算页）| `DEFEAT`（战败重来/复活页）。
  - **自动冻结联动**：只要 `modal !== 'NONE'`，PixiJS 主循环必须自动暂停（`isPaused = true`），关闭弹窗后恢复。

## 7. 音频规范（Howler.js）
- 所有 BGM（推图电子国风曲、Boss 战变奏曲）与 SFX（挥空、命中金属、电弧爆裂、UI 像素点击音）通过 `AudioManager` 统一管理。
- 必须在用户首次点击屏幕（如点击 `TITLE` 页面的“开始游戏”）时解锁 Web Audio 上下文，并提供全局静音开关。

## 8. Agent 自动化验证契约（Verification Loop）
- 在 `window.__GAME_DEBUG__` 暴露只读调试对象：`{ screen, modal, playerPos, currentWeapon, fps, activeEnemies }`。
- 每次完成代码修改后，必须通过内置浏览器执行自检：
  1. 启动 `npm run dev`，确认无控制台报错及跨域/资源 404。
  2. 验证从 `BOOT -> TITLE -> STAGE_MAP -> BATTLE` 完整状态流转，并测试打开 `PAUSE` 弹窗时游戏画面逻辑冻结。
  3. 验证在 `BATTLE` 中按 `W` 键移动时 `worldY` 不会越过护栏上边界，且触发 `equipWeapon` 后角色手部武器贴图与攻击特效同步切换。
