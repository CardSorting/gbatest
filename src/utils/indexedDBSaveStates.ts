/**
 * IndexedDB-based save state storage for larger capacity
 * Replaces localStorage with IndexedDB for unlimited storage
 */

export interface SaveStateDB {
  id: string;
  name: string;
  timestamp: Date;
  screenshot?: string;
  romName: string;
  data: string; // JSON string for manual save states or base64 for traditional
  size: number;
  version: string;
  isManual?: boolean;
  autoSave?: boolean; // Flag for auto-generated saves
}

class IndexedDBSaveStateManager {
  private static readonly DB_NAME = 'GBASaveStates';
  private static readonly DB_VERSION = 1;
  private static readonly STORE_NAME = 'saveStates';
  private static readonly AUTO_SAVE_INTERVAL = 30000; // 30 seconds
  private static readonly MAX_AUTO_SAVES = 10; // Keep last 10 auto-saves
  private db: IDBDatabase | null = null;
  private autoSaveInterval: number | null = null;

  /**
   * Initialize IndexedDB
   */
  async initialize(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(IndexedDBSaveStateManager.DB_NAME, IndexedDBSaveStateManager.DB_VERSION);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        
        // Create object store if it doesn't exist
        if (!db.objectStoreNames.contains(IndexedDBSaveStateManager.STORE_NAME)) {
          const store = db.createObjectStore(IndexedDBSaveStateManager.STORE_NAME, { keyPath: 'id' });
          
          // Create indexes for efficient querying
          store.createIndex('romName', 'romName', { unique: false });
          store.createIndex('timestamp', 'timestamp', { unique: false });
          store.createIndex('autoSave', 'autoSave', { unique: false });
          store.createIndex('romName_autoSave', ['romName', 'autoSave'], { unique: false });
        }
      };
    });
  }

  /**
   * Check if IndexedDB is supported
   */
  static isSupported(): boolean {
    return 'indexedDB' in window;
  }

  /**
   * Load all save states for a ROM
   */
  async loadSaveStates(romName: string): Promise<SaveStateDB[]> {
    if (!this.db) await this.initialize();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([IndexedDBSaveStateManager.STORE_NAME], 'readonly');
      const store = transaction.objectStore(IndexedDBSaveStateManager.STORE_NAME);
      const index = store.index('romName');
      
      const request = index.getAll(romName);
      
      request.onsuccess = () => {
        const states = request.result.map(state => ({
          ...state,
          timestamp: new Date(state.timestamp)
        }));
        resolve(states);
      };
      
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Save save states to IndexedDB
   */
  async saveSaveStates(romName: string, states: SaveStateDB[]): Promise<void> {
    if (!this.db) await this.initialize();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([IndexedDBSaveStateManager.STORE_NAME], 'readwrite');
      const store = transaction.objectStore(IndexedDBSaveStateManager.STORE_NAME);

      // Clear existing states for this ROM
      const index = store.index('romName');
      const clearRequest = index.openCursor(romName);
      
      clearRequest.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        } else {
          // Add all new states
          let completed = 0;
          states.forEach(state => {
            const addRequest = store.add(state);
            addRequest.onsuccess = () => {
              completed++;
              if (completed === states.length) {
                resolve();
              }
            };
            addRequest.onerror = () => reject(addRequest.error);
          });

          if (states.length === 0) {
            resolve();
          }
        }
      };
      
      clearRequest.onerror = () => reject(clearRequest.error);
    });
  }

  /**
   * Create a new save state
   */
  async createSaveState(
    romName: string,
    data: string,
    screenshot?: string,
    name?: string,
    isManual: boolean = false,
    autoSave: boolean = false
  ): Promise<SaveStateDB> {
    const states = await this.loadSaveStates(romName);
    
    const newState: SaveStateDB = {
      id: this.generateId(),
      name: name || (autoSave ? `Auto Save ${new Date().toLocaleTimeString()}` : `Save ${states.filter(s => !s.autoSave).length + 1}`),
      timestamp: new Date(),
      screenshot,
      romName,
      data,
      size: data.length,
      version: '1.0',
      isManual,
      autoSave
    };

    // Handle auto-save cleanup
    if (autoSave) {
      const autoSaves = states.filter(s => s.autoSave);
      if (autoSaves.length >= IndexedDBSaveStateManager.MAX_AUTO_SAVES) {
        // Remove oldest auto-saves
        const toRemove = autoSaves
          .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
          .slice(0, autoSaves.length - IndexedDBSaveStateManager.MAX_AUTO_SAVES + 1);
        
        for (const state of toRemove) {
          await this.deleteSaveState(romName, state.id);
        }
      }
    }

    const updatedStates = [...states, newState];
    await this.saveSaveStates(romName, updatedStates);
    return newState;
  }

  /**
   * Get a specific save state
   */
  async getSaveState(romName: string, stateId: string): Promise<SaveStateDB | undefined> {
    if (!this.db) await this.initialize();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([IndexedDBSaveStateManager.STORE_NAME], 'readonly');
      const store = transaction.objectStore(IndexedDBSaveStateManager.STORE_NAME);
      
      const request = store.get(stateId);
      
      request.onsuccess = () => {
        const state = request.result;
        if (state && state.romName === romName) {
          resolve({
            ...state,
            timestamp: new Date(state.timestamp)
          });
        } else {
          resolve(undefined);
        }
      };
      
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Delete a save state
   */
  async deleteSaveState(romName: string, stateId: string): Promise<boolean> {
    if (!this.db) await this.initialize();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([IndexedDBSaveStateManager.STORE_NAME], 'readwrite');
      const store = transaction.objectStore(IndexedDBSaveStateManager.STORE_NAME);
      
      const request = store.delete(stateId);
      
      request.onsuccess = () => resolve(true);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Update save state metadata
   */
  async updateSaveState(romName: string, stateId: string, updates: Partial<SaveStateDB>): Promise<boolean> {
    if (!this.db) await this.initialize();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([IndexedDBSaveStateManager.STORE_NAME], 'readwrite');
      const store = transaction.objectStore(IndexedDBSaveStateManager.STORE_NAME);
      
      const request = store.get(stateId);
      
      request.onsuccess = () => {
        const state = request.result;
        if (state && state.romName === romName) {
          const updatedState = { ...state, ...updates };
          const updateRequest = store.put(updatedState);
          
          updateRequest.onsuccess = () => resolve(true);
          updateRequest.onerror = () => reject(updateRequest.error);
        } else {
          resolve(false);
        }
      };
      
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Get storage statistics
   */
  async getStorageStats(romName: string): Promise<{
    count: number;
    totalSize: number;
    oldestSave: Date | null;
    newestSave: Date | null;
    autoSaveCount: number;
  }> {
    const states = await this.loadSaveStates(romName);
    
    if (states.length === 0) {
      return { 
        count: 0, 
        totalSize: 0, 
        oldestSave: null, 
        newestSave: null,
        autoSaveCount: 0 
      };
    }

    const totalSize = states.reduce((sum, state) => sum + state.size, 0);
    const timestamps = states.map(s => s.timestamp.getTime());
    const autoSaveCount = states.filter(s => s.autoSave).length;
    
    return {
      count: states.length,
      totalSize,
      oldestSave: new Date(Math.min(...timestamps)),
      newestSave: new Date(Math.max(...timestamps)),
      autoSaveCount
    };
  }

  /**
   * Clear all save states for a ROM
   */
  async clearSaveStates(romName: string): Promise<void> {
    if (!this.db) await this.initialize();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([IndexedDBSaveStateManager.STORE_NAME], 'readwrite');
      const store = transaction.objectStore(IndexedDBSaveStateManager.STORE_NAME);
      const index = store.index('romName');
      
      const request = index.openCursor(romName);
      
      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        } else {
          resolve();
        }
      };
      
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Export save states as downloadable file
   */
  async exportSaveStates(romName: string): Promise<Blob> {
    const states = await this.loadSaveStates(romName);
    const exportData = {
      romName,
      exportDate: new Date().toISOString(),
      version: '1.0',
      states
    };

    return new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json'
    });
  }

  /**
   * Import save states from file
   */
  async importSaveStates(file: File, romName: string): Promise<number> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = async (e) => {
        try {
          const importData = JSON.parse(e.target?.result as string);
          
          if (!importData.states || !Array.isArray(importData.states)) {
            reject(new Error('Invalid import format'));
            return;
          }

          const importedStates: SaveStateDB[] = importData.states.map((state: any) => ({
            ...state,
            romName, // Ensure ROM name matches current game
            timestamp: new Date(state.timestamp)
          }));

          const existingStates = await this.loadSaveStates(romName);
          const mergedStates = [...existingStates, ...importedStates];
          
          // Remove duplicates
          const uniqueStates = mergedStates.filter((state, index, self) =>
            index === self.findIndex(s => 
              s.timestamp.getTime() === state.timestamp.getTime() && 
              s.data === state.data
            )
          );

          await this.saveSaveStates(romName, uniqueStates);
          resolve(importedStates.length);
        } catch (error) {
          reject(error);
        }
      };

      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsText(file);
    });
  }

  /**
   * Start auto-save functionality
   */
  startAutoSave(emulator: any, romName: string): void {
    if (this.autoSaveInterval) {
      this.stopAutoSave();
    }

    this.autoSaveInterval = window.setInterval(async () => {
      try {
        // Check if emulator is running
        if (!emulator || emulator.paused) return;

        let screenshot;
        try {
          if (emulator.video && emulator.video.canvas) {
            screenshot = emulator.video.canvas.toDataURL('image/png');
          }
        } catch (error) {
          console.warn('Failed to capture screenshot for auto-save:', error);
        }

        // Create auto-save
        await this.createSaveState(
          romName,
          JSON.stringify({ autoSave: true, timestamp: Date.now() }),
          screenshot,
          undefined,
          true,
          true
        );

        console.log('Auto-save created');
      } catch (error) {
        console.error('Auto-save failed:', error);
      }
    }, IndexedDBSaveStateManager.AUTO_SAVE_INTERVAL);
  }

  /**
   * Stop auto-save functionality
   */
  stopAutoSave(): void {
    if (this.autoSaveInterval) {
      clearInterval(this.autoSaveInterval);
      this.autoSaveInterval = null;
    }
  }

  /**
   * Get all ROMs with save states
   */
  async getROMSWithSaveStates(): Promise<string[]> {
    if (!this.db) await this.initialize();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([IndexedDBSaveStateManager.STORE_NAME], 'readonly');
      const store = transaction.objectStore(IndexedDBSaveStateManager.STORE_NAME);
      
      const request = store.getAll();
      
      request.onsuccess = () => {
        const states = request.result;
        const roms = [...new Set(states.map(state => state.romName))];
        resolve(roms);
      };
      
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

// Singleton instance
export const indexedDBSaveStateManager = new IndexedDBSaveStateManager();
