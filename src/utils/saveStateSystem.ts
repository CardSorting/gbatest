/**
 * Comprehensive save state system with IndexedDB and localStorage support
 * Provides unlimited storage capacity and enhanced features
 */

import { ManualSaveStateManager, ManualSaveState } from './manualSaveStates';

export interface SaveState {
  id: string;
  name: string;
  timestamp: Date;
  screenshot?: string;
  romName: string;
  data: string; // JSON string for manual save states, base64 for traditional
  size: number;
  version: string;
  isManual?: boolean;
  autoSave?: boolean;
}

export interface StorageStats {
  count: number;
  totalSize: number;
  oldestSave: Date | null;
  newestSave: Date | null;
  romName: string;
}

class SaveStateSystem {
  private static readonly DB_NAME = 'GBASaveStates';
  private static readonly DB_VERSION = 1;
  private static readonly STORE_NAME = 'saveStates';
  private static readonly LOCAL_STORAGE_PREFIX = 'gba_saves_';
  private static readonly VERSION = '2.0';
  private static readonly MAX_LOCAL_STORAGE_SIZE = 5 * 1024 * 1024; // 5MB
  private db: IDBDatabase | null = null;
  private useIndexedDB: boolean = false;

  constructor() {
    this.checkIndexedDBSupport();
  }

  /**
   * Check if IndexedDB is supported and initialize
   */
  private async checkIndexedDBSupport(): Promise<void> {
    if ('indexedDB' in window) {
      try {
        await this.initializeDB();
        this.useIndexedDB = true;
        console.log('✅ IndexedDB save state system initialized');
      } catch (error) {
        console.warn('⚠️ IndexedDB not available, falling back to localStorage:', error);
        this.useIndexedDB = false;
      }
    } else {
      console.warn('⚠️ IndexedDB not supported, using localStorage');
      this.useIndexedDB = false;
    }
  }

  /**
   * Initialize IndexedDB
   */
  private async initializeDB(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(SaveStateSystem.DB_NAME, SaveStateSystem.DB_VERSION);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        
        if (!db.objectStoreNames.contains(SaveStateSystem.STORE_NAME)) {
          const store = db.createObjectStore(SaveStateSystem.STORE_NAME, { keyPath: 'id' });
          store.createIndex('romName', 'romName', { unique: false });
          store.createIndex('timestamp', 'timestamp', { unique: false });
          store.createIndex('autoSave', 'autoSave', { unique: false });
          store.createIndex('romName_autoSave', ['romName', 'autoSave'], { unique: false });
        }
      };
    });
  }

  /**
   * Load all save states for a ROM
   */
  async loadSaveStates(romName: string): Promise<SaveState[]> {
    if (this.useIndexedDB && this.db) {
      return this.loadFromIndexedDB(romName);
    } else {
      return this.loadFromLocalStorage(romName);
    }
  }

  /**
   * Load from IndexedDB
   */
  private async loadFromIndexedDB(romName: string): Promise<SaveState[]> {
    if (!this.db) await this.initializeDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([SaveStateSystem.STORE_NAME], 'readonly');
      const store = transaction.objectStore(SaveStateSystem.STORE_NAME);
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
   * Load from localStorage
   */
  private loadFromLocalStorage(romName: string): SaveState[] {
    try {
      const key = `${SaveStateSystem.LOCAL_STORAGE_PREFIX}${romName}`;
      const saved = localStorage.getItem(key);
      
      if (!saved) return [];

      const parsed = JSON.parse(saved);
      
      if (!Array.isArray(parsed)) {
        console.warn('Invalid save state format, returning empty array');
        return [];
      }

      return parsed.map((state: any) => ({
        ...state,
        timestamp: new Date(state.timestamp)
      }));
    } catch (error) {
      console.error('Failed to load save states from localStorage:', error);
      return [];
    }
  }

  /**
   * Save save states
   */
  async saveSaveStates(romName: string, states: SaveState[]): Promise<void> {
    if (this.useIndexedDB && this.db) {
      await this.saveToIndexedDB(romName, states);
    } else {
      this.saveToLocalStorage(romName, states);
    }
  }

  /**
   * Save to IndexedDB
   */
  private async saveToIndexedDB(romName: string, states: SaveState[]): Promise<void> {
    if (!this.db) await this.initializeDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([SaveStateSystem.STORE_NAME], 'readwrite');
      const store = transaction.objectStore(SaveStateSystem.STORE_NAME);
      
      // Clear existing states for this ROM
      const clearRequest = store.index('romName').openCursor(IDBKeyRange.only(romName));
      
      clearRequest.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        } else {
          // Add new states
          states.forEach(state => {
            store.add({
              ...state,
              timestamp: state.timestamp.toISOString()
            });
          });
        }
      };
      
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  /**
   * Save to localStorage
   */
  private saveToLocalStorage(romName: string, states: SaveState[]): void {
    try {
      const key = `${SaveStateSystem.LOCAL_STORAGE_PREFIX}${romName}`;
      const serializable = states.map(state => ({
        ...state,
        timestamp: state.timestamp.toISOString()
      }));

      const data = JSON.stringify(serializable);
      
      // Check storage quota
      const estimatedSize = new Blob([data]).size;
      if (estimatedSize > SaveStateSystem.MAX_LOCAL_STORAGE_SIZE) {
        console.warn('Save states approaching localStorage limit, consider using IndexedDB');
        // Remove oldest states to fit
        const reducedStates = this.reduceStatesForStorage(states, SaveStateSystem.MAX_LOCAL_STORAGE_SIZE);
        const reducedData = JSON.stringify(reducedStates.map(state => ({
          ...state,
          timestamp: state.timestamp.toISOString()
        })));
        localStorage.setItem(key, reducedData);
      } else {
        localStorage.setItem(key, data);
      }
    } catch (error) {
      console.error('Failed to save save states to localStorage:', error);
    }
  }

  /**
   * Generate a unique ID
   */
  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  /**
   * Convert ArrayBuffer to base64 string
   */
  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  /**
   * Convert base64 string to ArrayBuffer
   */
  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
  }

  /**
   * Reduce states to fit storage limit
   */
  private reduceStatesForStorage(states: SaveState[], maxSize: number): SaveState[] {
    let reduced = [...states];
    
    // Remove screenshots first to save space
    reduced = reduced.map(state => ({ ...state, screenshot: undefined }));
    
    // Remove oldest states if still too large
    const data = JSON.stringify(reduced.map(state => ({
      ...state,
      timestamp: state.timestamp.toISOString()
    })));
    
    if (new Blob([data]).size > maxSize) {
      const removeCount = Math.max(1, Math.floor(reduced.length * 0.25));
      reduced = reduced.slice(removeCount);
    }
    
    return reduced;
  }

  /**
   * Create a new save state
   */
  async createSaveState(
    romName: string,
    data: ArrayBuffer | string,
    screenshot?: string,
    name?: string,
    isManual: boolean = false,
    autoSave: boolean = false
  ): Promise<SaveState> {
    const states = await this.loadSaveStates(romName);
    
    const newState: SaveState = {
      id: this.generateId(),
      name: name || `Save ${states.length + 1}`,
      timestamp: new Date(),
      screenshot,
      romName,
      data: typeof data === 'string' ? data : this.arrayBufferToBase64(data),
      size: typeof data === 'string' ? data.length : data.byteLength,
      version: SaveStateSystem.VERSION,
      isManual,
      autoSave
    };

    const updatedStates = [...states, newState];
    await this.saveSaveStates(romName, updatedStates);

    return newState;
  }

  /**
   * Create a manual save state
   */
  async createManualSaveState(
    emulator: any,
    romName: string,
    screenshot?: string,
    name?: string,
    autoSave: boolean = false
  ): Promise<SaveState> {
    if (!ManualSaveStateManager.isEmulatorCompatible(emulator)) {
      throw new Error('Emulator does not support manual save states');
    }

    const manualSaveState = await ManualSaveStateManager.createSaveState(emulator, romName);
    const serializedData = JSON.stringify(manualSaveState);
    
    // Validate serialization integrity
    try {
      const deserialized = JSON.parse(serializedData);
      if (!ManualSaveStateManager.validateSaveState(deserialized)) {
        throw new Error('Save state failed validation after serialization');
      }
    } catch (error) {
      throw new Error(`Save state serialization validation failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    
    return this.createSaveState(
      romName,
      serializedData,
      screenshot,
      name,
      true,
      autoSave
    );
  }

  /**
   * Load a save state
   */
  async loadSaveState(emulator: any, saveState: SaveState): Promise<void> {
    if (saveState.isManual) {
      await this.loadManualSaveState(emulator, saveState);
    } else {
      await this.loadTraditionalSaveState(emulator, saveState);
    }
  }

  /**
   * Load a manual save state
   */
  private async loadManualSaveState(emulator: any, saveState: SaveState): Promise<void> {
    if (!saveState.isManual) {
      throw new Error('This is not a manual save state');
    }

    try {
      const manualSaveState: ManualSaveState = JSON.parse(saveState.data);
      
      if (!ManualSaveStateManager.validateSaveState(manualSaveState)) {
        throw new Error('Save state failed validation');
      }

      if (!ManualSaveStateManager.isEmulatorCompatible(emulator)) {
        throw new Error('Current emulator is not compatible with this save state');
      }

      await ManualSaveStateManager.restoreSaveState(emulator, manualSaveState);
    } catch (error) {
      throw new Error(`Failed to load manual save state: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Load a traditional save state
   */
  private async loadTraditionalSaveState(emulator: any, saveState: SaveState): Promise<void> {
    if (saveState.isManual) {
      throw new Error('This is not a traditional save state');
    }

    if (typeof emulator.defrost !== 'function') {
      throw new Error('Emulator does not support traditional save states');
    }

    const data = this.base64ToArrayBuffer(saveState.data);
    emulator.defrost(data);
  }

  /**
   * Delete a save state
   */
  async deleteSaveState(romName: string, stateId: string): Promise<boolean> {
    const states = await this.loadSaveStates(romName);
    const filteredStates = states.filter(state => state.id !== stateId);
    
    if (filteredStates.length === states.length) {
      return false;
    }

    await this.saveSaveStates(romName, filteredStates);
    return true;
  }

  /**
   * Update save state metadata
   */
  async updateSaveState(romName: string, stateId: string, updates: Partial<SaveState>): Promise<boolean> {
    const states = await this.loadSaveStates(romName);
    const stateIndex = states.findIndex(state => state.id === stateId);
    
    if (stateIndex === -1) return false;

    states[stateIndex] = { ...states[stateIndex], ...updates };
    await this.saveSaveStates(romName, states);
    
    return true;
  }

  /**
   * Get storage statistics
   */
  async getStorageStats(romName: string): Promise<StorageStats> {
    const states = await this.loadSaveStates(romName);
    
    if (states.length === 0) {
      return { count: 0, totalSize: 0, oldestSave: null, newestSave: null, romName };
    }

    const totalSize = states.reduce((sum, state) => sum + state.size, 0);
    const timestamps = states.map(s => s.timestamp);
    
    return {
      count: states.length,
      totalSize,
      oldestSave: new Date(Math.min(...timestamps.map(t => t.getTime()))),
      newestSave: new Date(Math.max(...timestamps.map(t => t.getTime()))),
      romName
    };
  }

  /**
   * Clear all save states for a ROM
   */
  async clearSaveStates(romName: string): Promise<void> {
    if (this.useIndexedDB && this.db) {
      if (!this.db) await this.initializeDB();
      
      return new Promise((resolve, reject) => {
        const transaction = this.db!.transaction([SaveStateSystem.STORE_NAME], 'readwrite');
        const store = transaction.objectStore(SaveStateSystem.STORE_NAME);
        const index = store.index('romName');
        
        const request = index.openCursor(IDBKeyRange.only(romName));
        
        request.onsuccess = (event) => {
          const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
          if (cursor) {
            cursor.delete();
            cursor.continue();
          }
        };
        
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });
    } else {
      const key = `${SaveStateSystem.LOCAL_STORAGE_PREFIX}${romName}`;
      localStorage.removeItem(key);
    }
  }

  /**
   * Export save states as downloadable file
   */
  async exportSaveStates(romName: string): Promise<Blob> {
    const states = await this.loadSaveStates(romName);
    const exportData = {
      romName,
      exportDate: new Date().toISOString(),
      version: SaveStateSystem.VERSION,
      storageType: this.useIndexedDB ? 'indexeddb' : 'localstorage',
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
      
      reader.onload = async (event) => {
        try {
          const content = event.target?.result as string;
          const importData = JSON.parse(content);
          
          if (!importData.states || !Array.isArray(importData.states)) {
            reject(new Error('Invalid import file format'));
            return;
          }

          // Filter states for the target ROM and update romName
          const statesToImport = importData.states
            .filter((state: any) => state.romName === importData.romName || !state.romName)
            .map((state: any) => ({
              ...state,
              romName,
              timestamp: new Date(state.timestamp)
            }));

          // Load existing states
          const existingStates = await this.loadSaveStates(romName);
          
          // Merge states, avoiding duplicates by ID
          const existingIds = new Set(existingStates.map(s => s.id));
          const newStates = statesToImport.filter((state: SaveState) => !existingIds.has(state.id));
          
          const allStates = [...existingStates, ...newStates];
          await this.saveSaveStates(romName, allStates);
          
          resolve(newStates.length);
        } catch (error) {
          reject(error);
        }
      };
      
      reader.onerror = () => reject(reader.error);
      reader.readAsText(file);
    });
  }
}

export default SaveStateSystem;
