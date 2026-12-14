# Wave 区域与地图边界重构

> 解决：wave 区域畸形、GO 提前放开、走一半卡住、刷怪坐标重叠。本文档定义**权威的边界规则与全部关卡的数值**。

---

## 一、问题根因（已定位）

| # | 问题 | 证据 |
|---|---|---|
| 1 | **wave 区域伸到地图外** | `1-4` / `1-5` 的 `worldWidth=1920/2240`，但 wave 排到 `2560`，越界 640/320。`2-2` 越界 320 |
| 2 | **窄波无法容纳战斗** | `1-3` 的 wave4/5 只有 `380/320` 宽，视口是 `640`，玩家没有周旋空间 |
| 3 | **放开边界不承接下一波** | `maxBoundX = nextWave.triggerX + 40`，玩家清完波只能再走 40px 就撞墙，而下一波区域还在远处 |
| 4 | **刷怪坐标被压成一点** | `clamp(xOffset, lockMinX+50, lockMaxX-50)`，320 宽的波只剩 220px 可用区间，多怪必然重叠 |
| 5 | **摄像机在窄波里无处可去** | `maxCamX = max(minCamX, maxBoundX - viewportWidth)`，区域宽度 < 640 时 `maxCamX = minCamX`，摄像机和边界脱节 |

---

## 二、权威规则

### 2.1 一条不变式（所有关卡必须满足）

```
对于第 i 波（0-indexed）：
  lockMaxX[i] - lockMinX[i] >= MIN_WAVE_WIDTH   // 640 = 一屏
  lockMaxX[i] <= stage.worldWidth
  lockMinX[0] == 0
  lockMaxX[last] == stage.worldWidth
  lockMinX[i+1] == lockMaxX[i] - WAVE_OVERLAP    // 40px 重叠，保证无缝
  lockMinX[i] < triggerX[i] < lockMaxX[i] - 80  // 触发点在区内且留出余量
```

### 2.2 常量

| 常量 | 值 | 含义 |
|---|---|---|
| `MIN_WAVE_WIDTH` | 640 | 单波区域宽度下限 = 一屏（`BASE_WIDTH_16_9`） |
| `WAVE_OVERLAP` | 40 | 相邻波重叠量，避免接缝处出现不可达区 |
| `TRIGGER_INSET` | 120 | 第一波触发点距左边界距离 |
| `TRIGGER_RATIO` | 0.42 | 后续波触发点位置（区域宽度的百分比，从左边算） |
| `SPAWN_PADDING` | 60 | 刷怪点距边界的留白（原为 50，加宽以适应 680 宽区域） |
| `SPAWN_MIN_GAP` | 90 | 同一批次内敌人最小水平间距 |

### 2.3 边界放开规则（改）

**旧**：
```ts
maxBoundX = Math.min(worldWidth, nextWave.triggerX + 40);
```

**新**：
```ts
// 清完当前波 → 开放到下一波区域的右边界，玩家可以一路走过去
maxBoundX = nextWave.lockMaxX;
```

理由：`triggerX` 是"进入下一波"的判定点，不是"能走多远"的限制。旧逻辑把两者混为一谈，导致玩家撞墙而地图上明明有空地。

### 2.4 摄像机规则（改）

- **区域宽度 >= 2 × viewportWidth**：摄像机跟随（`player.x - viewportWidth * 0.36`），并夹紧在 `[lockMinX, lockMaxX - viewportWidth]`
- **区域宽度 < 2 × viewportWidth**：**摄像机锁死**，固定在 `lockMinX + (区域宽 - viewportWidth) / 2`，不跟随玩家
- 波切换时摄像机在 0.25s 内平滑过渡到新位置

新增关卡字段：

```ts
interface StageWaveDef {
  // ...existing
  /** 摄像机模式，默认按区域宽度自动推导 */
  cameraMode?: 'follow' | 'locked';
}
```

### 2.5 刷怪坐标规则（改）

```ts
const usable = lockMaxX - lockMinX - SPAWN_PADDING * 2;
const count = batch.enemies.length;
const gap = Math.min(SPAWN_MIN_GAP, usable / Math.max(1, count - 1));

batch.enemies.forEach((def, i) => {
  // 优先尊重原配置坐标；若与同批其他敌人过近则按序号均匀分布
  let x = clamp(def.xOffset, lockMinX + SPAWN_PADDING, lockMaxX - SPAWN_PADDING);
  x = lockMinX + SPAWN_PADDING + gap * i + gap / 2;
  ...
});
```

保留 `def.xOffset` 作为**相对偏移的意图**，但当同批敌人过密时按序号均匀铺开，保证不重叠。

---

## 三、全部关卡数值重排

统一规则：每波宽度 **640 或 680**，重叠 40，`worldWidth` 按需扩展。

### 1-1 寒潮雪原（3 波）
| 波 | lockMinX | lockMaxX | 宽 | triggerX |
|---|---|---|---|---|
| 1 | 0 | 640 | 640 | 120 |
| 2 | 600 | 1280 | 680 | 885 |
| 3 | 1240 | 1920 | 680 | 1525 |

`worldWidth = 1920`（不变）

### 1-2（4 波）
| 波 | lockMinX | lockMaxX | 宽 | triggerX |
|---|---|---|---|---|
| 1 | 0 | 640 | 640 | 120 |
| 2 | 600 | 1280 | 680 | 885 |
| 3 | 1240 | 1920 | 680 | 1525 |
| 4 | 1880 | 2560 | 680 | 2165 |

`worldWidth = 2480 → 2560`

### 1-3（5 波）
| 波 | lockMinX | lockMaxX | 宽 | triggerX |
|---|---|---|---|---|
| 1 | 0 | 640 | 640 | 120 |
| 2 | 600 | 1280 | 680 | 885 |
| 3 | 1240 | 1920 | 680 | 1525 |
| 4 | 1880 | 2560 | 680 | 2165 |
| 5 | 2520 | 3200 | 680 | 2805 |

`worldWidth = 2480 → 3200`

### 1-4（6 波）
| 波 | lockMinX | lockMaxX | 宽 | triggerX |
|---|---|---|---|---|
| 1 | 0 | 640 | 640 | 120 |
| 2 | 600 | 1280 | 680 | 885 |
| 3 | 1240 | 1920 | 680 | 1525 |
| 4 | 1880 | 2560 | 680 | 2165 |
| 5 | 2520 | 3200 | 680 | 2805 |
| 6 | 3160 | 3840 | 680 | 3445 |

`worldWidth = 1920 → 3840`

### 1-5（6 波）
同上 1-4 的 6 波布局。

`worldWidth = 2240 → 3840`

### 2-1（5 波）
| 波 | lockMinX | lockMaxX | 宽 | triggerX |
|---|---|---|---|---|
| 1 | 0 | 640 | 640 | 120 |
| 2 | 600 | 1280 | 680 | 885 |
| 3 | 1240 | 1920 | 680 | 1525 |
| 4 | 1880 | 2560 | 680 | 2165 |
| 5 | 2520 | 3200 | 680 | 2805 |

`worldWidth = 2240 → 3200`

### 2-2（6 波）
同 1-4 的 6 波布局。

`worldWidth = 2560 → 3840`

### 2-3（5 波）
同 2-1 的 5 波布局。

`worldWidth = 2880 → 3200`

---

## 四、校验函数

新增 `src/game/validateStages.ts`：

```ts
export interface StageValidationError {
  stageId: string;
  waveIndex: number;
  message: string;
}

export function validateStages(stages: StageConfig[]): StageValidationError[] {
  const errors: StageValidationError[] = [];
  for (const stage of stages) {
    const waves = stage.waves;
    if (!waves.length) continue;

    if (waves[0].lockMinX !== 0) { /* ... */ }
    if (waves[waves.length - 1].lockMaxX !== stage.worldWidth) { /* ... */ }

    waves.forEach((w, i) => {
      // 宽度足够
      if (w.lockMaxX - w.lockMinX < MIN_WAVE_WIDTH) { /* ... */ }
      // 不越界
      if (w.lockMaxX > stage.worldWidth) { /* ... */ }
      // 触发点在区内
      if (!(w.lockMinX < w.triggerX && w.triggerX < w.lockMaxX - 80)) { /* ... */ }
      // 与下一波无缝
      if (i < waves.length - 1) {
        const next = waves[i + 1];
        if (next.lockMinX !== w.lockMaxX - WAVE_OVERLAP) { /* ... */ }
      }
    });
  }
  return errors;
}
```

**调用时机**：
- dev 模式（`?dev=1`）下 `GameEngine` 初始化时跑一次，有错误 `console.error` 并显示在调试面板
- 构建时可用 `npm run validate:stages` 单独检查（可选，本阶段不做）

---

## 五、调试可视化

`drawDebugWalkBounds` 扩展：
- 正常可走范围：绿色实线（现状）
- **下一波区域**：青色虚线框（新）
- **触发线**：黄色竖线（新）
- **摄像机会夹紧的范围**：灰色半透明矩形（新）

按 `?dev=1` 开启。

---

## 六、实施顺序

1. `constants.ts` 新增 `MIN_WAVE_WIDTH` / `WAVE_OVERLAP` / `SPAWN_PADDING` / `SPAWN_MIN_GAP`
2. 重排 8 个关卡的 `worldWidth` 与全部 wave 的 `lockMinX/lockMaxX/triggerX`
3. `GameEngine` 改 `maxBoundX` 放开规则
4. `GameEngine.updateCamera` 加 `cameraMode` 支持
5. `GameEngine.spawnBatch` 改刷怪坐标均匀分布
6. 新增 `validateStages.ts` 并在 dev 模式调用
7. `drawDebugWalkBounds` 扩展
8. `BackgroundRenderer` 适配新的 `worldWidth`（背景分段是否需要增加）

---

## 七、验收

- [ ] `validateStages` 对 8 个关卡 0 错误
- [ ] 1-4 全 6 波可从起点走到终点，不出现撞墙卡死
- [ ] 每波清完后 GO 出现，且能一路走到下一波触发点
- [ ] 窄波（640）摄像机锁死，不跟随
- [ ] 宽波（>=1280）摄像机跟随
- [ ] 同一批次多敌人不重叠
- [ ] `?dev=1` 能看到下一波区域和触发线
