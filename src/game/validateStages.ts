import type { StageConfig } from './types';
import { MIN_WAVE_WIDTH, WAVE_OVERLAP } from './constants';

export interface StageValidationError {
  stageId: string;
  waveIndex: number;
  message: string;
}

/**
 * 校验关卡 wave 区域配置是否满足不变式：
 *  - 每波宽度 >= MIN_WAVE_WIDTH（一屏）
 *  - 波区域不超出 worldWidth
 *  - 首波从 0 开始，末波结束于 worldWidth
 *  - 相邻波按 WAVE_OVERLAP 重叠，不留缝
 *  - triggerX 落在区域内且留出 80px 余量
 */
export function validateStages(stages: StageConfig[]): StageValidationError[] {
  const errors: StageValidationError[] = [];

  for (const stage of stages) {
    const waves = stage.waves;
    if (!waves || waves.length === 0) {
      errors.push({ stageId: stage.id, waveIndex: -1, message: '关卡没有任何 wave' });
      continue;
    }

    const first = waves[0];
    if (first.lockMinX !== 0) {
      errors.push({
        stageId: stage.id,
        waveIndex: 0,
        message: `首波 lockMinX 应为 0，实际 ${first.lockMinX}`,
      });
    }

    const last = waves[waves.length - 1];
    if (last.lockMaxX !== stage.worldWidth) {
      errors.push({
        stageId: stage.id,
        waveIndex: waves.length - 1,
        message: `末波 lockMaxX 应等于 worldWidth (${stage.worldWidth})，实际 ${last.lockMaxX}`,
      });
    }

    waves.forEach((wave, i) => {
      const width = wave.lockMaxX - wave.lockMinX;

      if (width < MIN_WAVE_WIDTH) {
        errors.push({
          stageId: stage.id,
          waveIndex: i,
          message: `wave 宽度 ${width} 小于下限 ${MIN_WAVE_WIDTH}`,
        });
      }

      if (wave.lockMaxX > stage.worldWidth) {
        errors.push({
          stageId: stage.id,
          waveIndex: i,
          message: `wave 右边界 ${wave.lockMaxX} 超出 worldWidth ${stage.worldWidth}`,
        });
      }

      if (wave.lockMinX < 0) {
        errors.push({
          stageId: stage.id,
          waveIndex: i,
          message: `wave 左边界 ${wave.lockMinX} 为负数`,
        });
      }

      if (!(wave.lockMinX < wave.triggerX && wave.triggerX < wave.lockMaxX - 80)) {
        errors.push({
          stageId: stage.id,
          waveIndex: i,
          message: `triggerX ${wave.triggerX} 不在 (${wave.lockMinX + 1}, ${wave.lockMaxX - 80}) 区间内`,
        });
      }

      if (i < waves.length - 1) {
        const next = waves[i + 1];
        const expectedMin = wave.lockMaxX - WAVE_OVERLAP;
        if (next.lockMinX !== expectedMin) {
          errors.push({
            stageId: stage.id,
            waveIndex: i,
            message: `下一波 lockMinX 应为 ${expectedMin}（当前波右边界 - 重叠 ${WAVE_OVERLAP}），实际 ${next.lockMinX}`,
          });
        }
        if (next.triggerX <= wave.triggerX) {
          errors.push({
            stageId: stage.id,
            waveIndex: i,
            message: `触发点未递增：当前 ${wave.triggerX}，下一波 ${next.triggerX}`,
          });
        }
      }
    });
  }

  return errors;
}
