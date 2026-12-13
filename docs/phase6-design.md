# Phase 6：体验优化设计文档

> 目标：把「能玩」变成「好玩」。本阶段只做表现层与手感，不动战斗数值、不动关卡配置、不动存档结构（除新增字段）。
>
> 前置状态：Phase 5 已完成并推送 `8882744`。

---

## 一、范围与取舍

| 项目 | 是否本阶段做 | 说明 |
|---|---|---|
| 粒子特效 | ✅ 优先 | 引入 pixelfx 库，替换/补强现有手写特效 |
| 伤害飘字分级 | ✅ | 普通/暴击/破盾/治疗/护盾 五类视觉分级 |
| 震屏分级 | ✅ | 轻击/重击/终结技/Boss 技 四级震幅 |
| BGM | ✅ | Web Audio 程序化合成（无版权素材） |
| 音效补强 | ✅ | 合成音，与 pixelfx 的视觉节奏对齐 |
| 性能优化 | ✅ | 对象池 + 渲染剔除 + 预加载 |
| 角色语音 | ❌ **不做** | 用户明确要求跳过 |
| 外部美术素材 | ❌ | 无素材，全部程序化生成 |

---

## 二、pixelfx 接入

### 2.1 库信息

- 仓库：https://github.com/patch-gg/pixelfx
- 许可证：**MIT**（代码与特效均可用，含商用；`NOTICE.md` 里的 Patch Pixel 字体不在 MIT 内，本阶段不使用该字体）
- 规模：244 个像素特效 / 21 类；每个特效是 `src/fx/<category>/<name>.js` 的一个小模块
- 无运行时依赖，可直接在 PixiJS / Canvas 中使用
- 核心 API：
  ```js
  import { createFrame, clearFrame, createFx, composite } from 'pixelfx';
  import * as frostNova from 'pixelfx/fx/ice/frost-nova';

  const frame = createFrame(320, 180);            // 游戏像素分辨率
  const img = new ImageData(320, 180);
  const fx = createFx(frostNova, {
    x: 160, y: 140,
    flip: false, angle: 0, seed: 12345,
    palette: ['#041018', '#1c3a4a', '#2A7B76', '#449DDF', '#cfe9ff', '#ffffff'],
    light: 1,
  });

  function tick(dt) {
    fx.update(dt);
    clearFrame(frame);
    fx.draw(frame, 'back');    // 角色身后的层
    drawCharacters();
    fx.draw(frame, 'front');   // 角色身前的层
    composite(frame, img.data, backgroundColor);
    ctx.putImageData(img, 0, 0);
  }
  ```
- 安装：`npm i github:patch-gg/pixelfx`（或只拷 `src/core` + 需要的特效）

### 2.2 关键约束（必须遵守）

1. **调色板必须是暗→亮渐变的 hex ramp**，长度 4–6。本项目统一使用 TiTu 品牌色系：
   - 冰系：`['#041018','#0d2a3a','#2A7B76','#449DDF','#cfe9ff','#ffffff']`
   - 火系：`['#041018','#3a1a0d','#8a3a10','#c9631b','#f2a24a','#fff2cc']`
   - 物理：`['#041018','#1f2733','#4a5568','#8b95a5','#d6dde8','#ffffff']`
   - 治疗：`['#041018','#0d3a2a','#1f7a5a','#48B8B0','#a8f0e0','#ffffff']`
   - 护盾/雷：`['#041018','#1a1d44','#333d8a','#5c6fd6','#a8b8ff','#ffffff']`
2. **每个特效实例必须带固定 `seed`**，才能保证帧 40 每次都是同一张（便于调试和回放）。
3. **本地空间**：特效以自己的原点为中心绘制，方向性特效默认朝右。需要朝左时传 `flip: true`，不要改特效代码。
4. **`update(dt)` 用秒**，不是毫秒。
5. 特效分辨率是**像素级**的（如 `288×192`），绘制到 `#game-stage` 时需要用 `image-rendering: pixelated` 或 PixiJS `texture.scaleMode = 'nearest'` 放大，否则会糊。

### 2.3 本项目要用的特效应清单

按战斗事件映射，只挑真正需要的，不做全量引入。

#### 普攻命中
| 事件 | pixelfx 特效 | 尺寸 | 用途 |
|---|---|---|---|
| 普通攻击命中 | `impacts/hit-spark` | 136×80 | 默认命中火花 |
| 暴击命中 | `impacts/crit-hit` | 216×136 | 暴击专用，配大号飘字 |
| 破盾 | `impacts/shield-block` | 148×104 | 护盾破碎 |
| 弹反成功 | `impacts/parry` | 200×112 | 目前弹反无特效，补上 |
| 重击落点 | `impacts/ground-slam` | 288×208 | 重击/终结技落点 |

#### 技能特效（按属性）
| 属性 | 技能光效 | pixelfx 特效 |
|---|---|---|
| 冰 | 战技命中 | `ice/frost-nova` (288×192) |
| 冰 | 终结技 | `ice/ice-shatter` (224×112) + `ice/snowflake-burst` (140×120) |
| 火 | 战技命中 | `fire/fire-ring` (224×128) |
| 火 | 终结技 | `fire/flame-pillar` (184×256) |
| 雷 | 战技命中 | `lightning/zap-hit` (144×112) |
| 雷 | 终结技 | `lightning/lightning-strike` (240×264) |
| 物理 | 战技命中 | `melee/heavy-cleave` (208×116) |
| 物理 | 终结技 | `melee/spin-slash` (208×104) |
| 虚数 | 战技命中 | `arcane/mana-burst` (208×150) |
| 量子 | 战技命中 | `scifi/glitch` (88×64) + `explosions/plasma-explosion` (224×200) |

#### 状态与敌人
| 事件 | pixelfx 特效 | 说明 |
|---|---|---|
| 敌人冻结 | `status/frozen` (72×64, loop) | 挂在敌人身上循环 |
| 敌人燃烧 | `status/burning` (72×80, loop) | 同上 |
| 敌人中毒 | `status/poisoned` (72×64, loop) | 同上 |
| 敌人眩晕 | `status/stunned` (60×64, loop) | 同上 |
| 敌人死亡（普通） | `spawn/poof` (112×92) | 轻量消散 |
| 敌人死亡（精英/Boss） | `spawn/shatter-death` (172×96) | 碎裂 |
| 敌人刷新预告 | `spawn/spawn-portal` (208×150) | **替换现有的 1 秒光效预告**（需保留 1 秒时长与位置语义） |
| Boss 登场 | `spawn/summon-rise` (176×116) | Boss 首次入场 |

#### 环境与天气
| 场景 | pixelfx 特效 | 说明 |
|---|---|---|
| 雪原关卡（1-x） | `weather/snow` (320×180, loop) | 全屏底层，粒子密度随关 |
| 暴风雪关（2-3 等） | `weather/blizzard` (320×180, loop) | 叠加在 `weather/snow` 之上 |
| 机械关卡（2-x） | `weather/fireflies` (320×180, loop) + `scifi/laser-grid` | 冷色光点 + 地面网格 |
| Boss 场地 | `weather/fog` (320×180, loop) | 低对比雾气，压暗背景 |
| 关卡进入 | `transitions/slash-wipe` (320×180) | 战斗开始转场 |
| 关卡退出 | `transitions/pixel-dissolve` (320×180) | 结算转场 |

#### UI
| 场景 | pixelfx 特效 | 说明 |
|---|---|---|
| 连击数弹跳 | `ui/combo-counter` (208×100) | 连击每 10 段触发一次 |
| 升级 | `ui/level-up` (176×138) | 角色升级 |
| 成就解锁 | `ui/achievement` (220×72) | 成就领取 |
| 关卡完成 | `ui/quest-complete` (204×92) | 结算页 |
| 抽卡出金 | `ui/confetti` (200×140) | 5★ 出货 |

### 2.4 接入架构

新建 `src/game/fx/PixiFxLayer.ts`：

```ts
interface FxRequest {
  effectId: string;       // 'ice/frost-nova'
  x: number;              // 世界坐标
  y: number;              // 世界坐标（底部对齐）
  scale?: number;         // 默认 1，按世界→屏幕缩放
  flip?: boolean;
  palette?: string[];     // 默认按属性取
  layer?: 'back' | 'front';
  seed?: number;
}

class PixiFxLayer {
  private active: ActiveFx[] = [];
  private pool: Map<string, ActiveFx[]> = new Map();  // 按 effectId 池化

  spawn(req: FxRequest): void;
  update(dt: number): void;
  draw(): void;            // 在 GameEngine.render 里调
  clear(): void;           // 切关/重开时调
}
```

- 特效绘制在**独立 Canvas 层**，用 `createFrame(w,h)` + `composite()` 生成 `ImageData`，再 `putImageData` 到一个离屏 canvas，最后作为 PixiJS `Sprite` 的 `texture` 源（`Texture.from(canvas)`），这样能复用 Pixi 的摄像机变换。
- 或者更简单：直接 `ctx.putImageData` 到一个覆盖在 `#game-stage` 之上的 `<canvas>`，用 CSS `image-rendering: pixelated`；世界→屏幕坐标由 `GameEngine` 提供当前摄像机矩阵。**推荐后者**，实现成本低且不影响现有 Pixi 渲染管线。
- 池化：同一 `effectId` 复用 `createFx` 实例，`seed` 每次重掷，`update` 从头开始（`fx.reset(seed)`，若无此 API 则销毁重建，但池最热门的 12 个特效）。

### 2.5 性能红线

- 同屏活动特效 ≤ **24** 个；超出时淘汰最老的
- 全屏天气特效（320×180）**最多 1 个**，且锁定 15fps 更新（不跟 60fps 重绘）
- 所有特效的 `composite()` 结果缓存到 canvas，**只在 `update()` 返回 true（有变化）时重绘**
- 移动端（`isMobile`）把全屏天气关掉，仅保留战斗内特效

---

## 三、伤害飘字分级

### 3.1 现状

现有飘字是单一白色数字上浮淡出，暴击无区别。

### 3.2 分级规则

| 类型 | 触发条件 | 字号 | 颜色 | 动效 |
|---|---|---|---|---|
| 普通伤害 | 默认 | 14px | `#e8eef5` | 上浮 28px，0.7s 淡出 |
| 暴击 | `isCrit` | 22px | `#F2D18B` 鎏金 | 上浮 44px，先放大 1.4x 再回落，0.9s；附 `ui/crit-number` pixelfx |
| 破盾 | 护盾值归零 | 18px | `#8fd8ff` | 横向抖开 + 碎裂感，0.8s |
| 治疗 | 恢复 HP | 14px | `#48B8B0` 青玉 | 向上飘 + 小十字图标 |
| 护盾获得 | 获得护盾 | 14px | `#a8b8ff` | 数字外套一圈六边形描边 |
| 持续伤害 | DoT tick | 12px | 对应属性色 | 小幅上浮，间隔 0.5s 合并显示 |

### 3.3 实现

- 新建 `src/game/fx/DamageNumbers.ts`，替换 `GameEngine` 现有的飘字数组
- 每个飘字对象：`{ x, y, text, kind, life, maxLife, vx, vy, scale }`
- 渲染：用一个 `requestAnimationFrame` 驱动的 DOM 层（复用现有做法）或 canvas `fillText`；**推荐 canvas**，避免大量 DOM 节点
- 合并规则：同一敌人 0.3s 内的同类伤害合并为一个数字（防 DoT 刷屏）

---

## 四、震屏分级

### 4.1 分级

| 等级 | 触发 | 幅度 | 时长 | 频率 |
|---|---|---|---|---|
| L1 轻 | 普攻命中 | 2px | 0.08s | 高频衰减 |
| L2 中 | 战技命中 / 暴击 | 5px | 0.14s | 中频 |
| L3 重 | 终结技 / 重击落地 | 10px | 0.25s | 低频 + 方向性 |
| L4 极重 | Boss 技能 / 破盾 | 16px | 0.4s | 双向抖动 |

### 4.2 实现

- 现有 `cameraShake` 改为 `shake(level: 1|2|3|4, dirX?: number, dirY?: number)`
- 方向性抖动：给 `dirX/dirY` 时沿该方向偏置，否则全向
- 叠加规则：多级同时触发取最高级，不累加幅度（防晕）

---

## 五、BGM 与音效（程序化合成）

### 5.1 约束

无素材 → 全部用 Web Audio `OscillatorNode` / `AudioBufferSourceNode` 程序合成。风格：冷冽电子 + 低频脉冲，契合「寒潮」主题。

### 5.2 BGM 设计

| 场景 | 调性 | BPM | 构成 |
|---|---|---|---|
| 主界面 | D 小调 | 72 | 长音 pad + 稀疏钢琴点 + 风雪环境底噪 |
| 选关 | A 小调 | 84 | 低音脉冲 + 三角波旋律 |
| 战斗（普通波） | D 小调 | 128 | 四踩底鼓 + 十六分音符琶音 + 弦乐刺 |
| Boss 战 | F 小调 | 140 | 双踩 + 失真低音 + 不协和铜管簇 |
| 抽卡 | C 大调 | 100 | 明亮琶音 + 上升滑音 |
| 结算胜利 | D 大调 | 90 | 大三和弦铺底 + 上扬旋律 |

实现要点：
- 用一个 `Sequencer` 类按 BPM 调度 `OscillatorNode`，不预生成音频文件
- 每个场景一个 `BgmTrack` 定义：`{ bpm, scale, chordProgression, patterns: { kick, snare, bass, arp, pad } }`
- 循环无缝：用 `AudioContext.currentTime` 精确排程，提前 0.1s 调度下一小节
- 切换 BGM 时 300ms 交叉淡入淡出

### 5.3 音效补强

现已有 SFX 表，本阶段补：

| 音效 | 合成方式 |
|---|---|
| 暴击命中 | 高频噪声 burst + 短促下滑音 |
| 弹反成功 | 金属撞击（两个不协和正弦 + 快速衰减）+ 上扬泛音 |
| 破盾 | 玻璃破碎（白噪 + 高通滤波 + 多段随机脉冲） |
| 终结技起手 | 低频上升扫频 0.6s |
| 终结技爆发 | 次低频冲击 + 长混响 |
| 敌人刷新预告 | 短促上升提示 + 空间感 |
| 波次清空 | 上行的三音琶音 |
| UI 点击 | 方波短脉冲 + 高通 |
| 抽卡出 4★ | 中频琶音 |
| 抽卡出 5★ | 长混响和弦 + 高频闪烁 |

### 5.4 音频架构

- `AudioManager` 已有 Howler.js。本阶段改成**双轨**：
  - Howler 继续管已有的短 SFX（若已有文件）
  - 新增 `ProceduralAudio` 类接管程序化 BGM 和合成 SFX
- 首次用户交互后 `resume()` AudioContext（浏览器策略）
- 全局音量：BGM / SFX 两个独立滑杆，存 localStorage

---

## 六、性能优化

### 6.1 对象池

| 对象 | 现状 | 本阶段 |
|---|---|---|
| 敌人 | 部分池化 | 补全，按 `type` 分池 |
| 特效 | 无 | 新建，按 `effectId` 池化 |
| 飘字 | 无 | 新建，固定 64 个槽位循环复用 |
| 投射物 | 部分 | 补全 |

### 6.2 渲染剔除

- 敌人：`worldX` 在 `[cameraX - 200, cameraX + viewportWidth + 200]` 之外时跳过 `draw`（但保留 `update` 以维持 AI 状态）
- 特效：同上
- 背景：远景层只重绘变化区域（现有实现已分段，确认没有每帧全量重绘）

### 6.3 资源预加载

- 进关前把所有会被用到的 pixelfx 特效模块 `import()` 一次（动态 import 后存在 Map 里）
- 首屏预加载：只加载主界面需要的那几个（`weather/snow` 等）
- 关内用到但未加载的特效，第一帧跳过绘制、异步加载后补上（不阻塞）

### 6.4 目标

- 桌面（Chrome）：稳定 60fps
- 移动端（iPhone 12 及以上）：≥45fps；移动端关闭全屏天气、特效上限降到 12
- 主包体积增幅 ≤ 150KB（只引入用到的特效，不做全量 `import 'pixelfx'`）

---

## 七、实施顺序

1. **接入 pixelfx 基础设施**：装依赖、写 `PixiFxLayer`、跑通一个特效（`impacts/hit-spark`）
2. **战斗特效替换**：命中/暴击/破盾/弹反/重击 + 按属性的战技与终结技
3. **敌人特效**：死亡、状态循环、刷新预告、Boss 登场
4. **环境与转场**：天气、关卡进出转场
5. **UI 特效**：连击、升级、成就、结算、抽卡
6. **飘字分级**
7. **震屏分级**
8. **BGM 合成 + 音效补强**
9. **性能优化 + 移动端适配**

每步独立提交，可单独回滚。

---

## 八、风险与对策

| 风险 | 影响 | 对策 |
|---|---|---|
| pixelfx 特效与现有画风不一致 | 视觉割裂 | 统一调色板到品牌色；先做 1 个对比截图确认风格 |
| 全屏天气吃性能 | 移动端掉帧 | 移动端直接关闭；桌面锁 15fps 更新 |
| 程序化 BGM 听起来「电子玩具」 | 破坏氛围 | 先做 1 个主界面 demo 让你听，不通过就不往下做 |
| 特效尺寸与游戏像素比例不匹配 | 特效过大/过小 | 先量 `BASE_HEIGHT=360` 下的像素比例，统一按世界单位换算 |
| 引入 pixelfx 与 PixiJS v8 渲染时机冲突 | 层级错乱 | 特效走独立 canvas 覆盖层，不进 Pixi 场景图 |

---

## 九、验收标准

- [ ] 命中/暴击/破盾/弹反/重击 各有独立视觉反馈，肉眼看得出区别
- [ ] 各属性战技与终结技特效不同
- [ ] 敌人死亡/状态/刷新预告均有特效；刷新预告仍为 1 秒且位置不变
- [ ] 至少 2 个关卡有独立环境天气
- [ ] 伤害飘字五类可区分
- [ ] 震屏四级可区分
- [ ] BGM 在 6 个场景可无缝切换
- [ ] 桌面 60fps、移动端 ≥45fps
- [ ] 主包增幅 ≤ 150KB

---

## 十、不做的事

- 角色语音（用户明确不做）
- 全量引入 244 个特效（只引入清单里的约 30 个）
- 改动任何战斗数值、关卡配置、敌人属性
- 改动 Phase 5 的装备/行迹/成就/图鉴逻辑
- Patch Pixel 字体（不在 MIT 内）
