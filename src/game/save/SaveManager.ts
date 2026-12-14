import type { GameSaveData } from './types';
import { createInitialSave } from './types';

const DB_NAME = 'StarRailWinterArcade';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const SAVE_KEY = 'main_save';

export class SaveManager {
  private db: IDBDatabase | null = null;
  private currentSave: GameSaveData | null = null;
  private autoSaveTimer: number | null = null;

  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => {
        console.error('[SaveManager] Failed to open IndexedDB:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        this.db = request.result;
        console.log('[SaveManager] IndexedDB opened successfully');
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
          console.log('[SaveManager] Created object store:', STORE_NAME);
        }
      };
    });
  }

  async load(): Promise<GameSaveData> {
    if (!this.db) {
      throw new Error('[SaveManager] Database not initialized');
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(SAVE_KEY);

      request.onerror = () => {
        console.error('[SaveManager] Failed to load save:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        if (request.result) {
          this.currentSave = request.result as GameSaveData;
          console.log('[SaveManager] Save loaded, version:', this.currentSave!.version);
          // 存档迁移：补充新角色和新关卡
          this.migrateSave(this.currentSave!);
          resolve(this.currentSave!);
        } else {
          // 没有存档，创建新存档
          console.log('[SaveManager] No save found, creating new save');
          this.currentSave = createInitialSave();
          this.save(this.currentSave);
          resolve(this.currentSave);
        }
      };
    });
  }

  async save(data?: GameSaveData): Promise<void> {
    if (!this.db) {
      throw new Error('[SaveManager] Database not initialized');
    }

    const saveData = data ?? this.currentSave;
    if (!saveData) {
      throw new Error('[SaveManager] No save data to save');
    }

    saveData.timestamp = Date.now();
    this.currentSave = saveData;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.put(saveData, SAVE_KEY);

      request.onerror = () => {
        console.error('[SaveManager] Failed to save:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        console.log('[SaveManager] Saved successfully');
        resolve();
      };
    });
  }

  getSave(): GameSaveData | null {
    return this.currentSave;
  }

  // 存档迁移：补充新角色和新关卡
  private migrateSave(data: GameSaveData): void {
    const initial = createInitialSave();
    let migrated = false;

    // 补充新角色
    for (const initChar of initial.characters) {
      if (!data.characters.find((c) => c.id === initChar.id)) {
        data.characters.push({ ...initChar });
        migrated = true;
        console.log('[SaveManager] Migrated new character:', initChar.id);
      }
    }

    // 补充新关卡
    for (const initStage of initial.stages) {
      if (!data.stages.find((s) => s.stageId === initStage.stageId)) {
        data.stages.push({ ...initStage });
        migrated = true;
        console.log('[SaveManager] Migrated new stage:', initStage.stageId);
      }
    }

    if (migrated) {
      this.save(data);
      console.log('[SaveManager] Save migration completed');
    }
  }

  // 自动存档（每 30 秒）
  startAutoSave(intervalMs = 30000): void {
    this.stopAutoSave();
    this.autoSaveTimer = window.setInterval(() => {
      if (this.currentSave) {
        this.save().catch((err) => {
          console.error('[SaveManager] Auto-save failed:', err);
        });
      }
    }, intervalMs);
    console.log('[SaveManager] Auto-save started, interval:', intervalMs);
  }

  stopAutoSave(): void {
    if (this.autoSaveTimer !== null) {
      window.clearInterval(this.autoSaveTimer);
      this.autoSaveTimer = null;
      console.log('[SaveManager] Auto-save stopped');
    }
  }

  // 导出存档为 JSON 字符串（用于备份）
  exportSave(): string {
    if (!this.currentSave) {
      throw new Error('[SaveManager] No save to export');
    }
    return JSON.stringify(this.currentSave, null, 2);
  }

  // 从 JSON 字符串导入存档
  async importSave(json: string): Promise<void> {
    try {
      const data = JSON.parse(json) as GameSaveData;
      // 简单验证
      if (!data.version || !data.characters || !data.currency) {
        throw new Error('Invalid save data format');
      }
      await this.save(data);
      console.log('[SaveManager] Save imported successfully');
    } catch (err) {
      console.error('[SaveManager] Failed to import save:', err);
      throw err;
    }
  }

  // 删除存档（重置游戏）
  async deleteSave(): Promise<void> {
    if (!this.db) {
      throw new Error('[SaveManager] Database not initialized');
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.delete(SAVE_KEY);

      request.onerror = () => {
        console.error('[SaveManager] Failed to delete save:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        this.currentSave = null;
        console.log('[SaveManager] Save deleted');
        resolve();
      };
    });
  }

  destroy(): void {
    this.stopAutoSave();
    if (this.db) {
      this.db.close();
      this.db = null;
    }
    this.currentSave = null;
  }
}

// 全局单例
export const saveManager = new SaveManager();
