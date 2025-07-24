/**
 * mGBA Save State Manager
 * Provides a unified interface for mGBA's built-in save state functionality
 * with proper persistence across browser sessions using IndexedDB
 */

export interface MGBASaveState {
  id: string;
  name: string;
  timestamp: Date;
  screenshot?: string;
  romName: string;
  data: Uint8Array;
  size: number;
  version: string;
  slot: number;
}

export interface StorageStats {
  count: number;
  totalSize: number;
  oldestSave: Date | null;
  newestSave: Date | null;
  romName: string;
}

export class MGBASaveStateManager {
  private static readonly DB_NAME = 'MGBASaveStates';
  private static readonly DB_VERSION = 1;
  private static readonly STORE_NAME = 'saveStates';
  private static readonly VERSION = '1.0';
  private static readonly MAX_SAVE_STATES = 10; // mGBA supports slots 0-9
  
  private static db: IDBDatabase | null = null;

  /**
   * Initialize IndexedDB for persistent save state storage
   */
  static async initializeDB(): Promise<void> {
    if (this.db) return;

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.DB_NAME, this.DB_VERSION);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        
        if (!db.objectStoreNames.contains(this.STORE_NAME)) {
          const store = db.createObjectStore(this.STORE_NAME, { keyPath: 'id' });
          store.createIndex('romName', 'romName', { unique: false });
          store.createIndex('timestamp', 'timestamp', { unique: false });
          store.createIndex('slot', 'slot', { unique: false });
          store.createIndex('romName_slot', ['romName', 'slot'], { unique: true });
        }
      };
    });
  }

  /**
   * Create a save state using mGBA's built-in functionality
   */
  static async createSaveState(
    mgbaEmulator: any,
    romName: string,
    slot: number,
    screenshot?: string,
    name?: string
  ): Promise<MGBASaveState> {
    await this.initializeDB();

    if (!mgbaEmulator || typeof mgbaEmulator.createSaveState !== 'function') {
      throw new Error('mGBA emulator not available or save states not supported');
    }

    // Create save state in mGBA
    const success = mgbaEmulator.createSaveState(slot);
    if (!success) {
      throw new Error(`Failed to create save state in slot ${slot}`);
    }

    // Get the save state data from mGBA's file system
    const saveStateData = mgbaEmulator.getSaveState(`${this.getSaveStateName(romName, slot)}`);
    
    if (!saveStateData || saveStateData.length === 0) {
      throw new Error('Save state was created but no data was found');
    }

    const newState: MGBASaveState = {
      id: this.generateId(romName, slot),
      name: name || `Save State ${slot + 1}`,
      timestamp: new Date(),
      screenshot,
      romName,
      data: saveStateData,
      size: saveStateData.length,
      version: this.VERSION,
      slot
    };

    // Store in IndexedDB for persistence
    await this.storeSaveState(newState);

    return newState;
  }

  /**
   * Load a save state using mGBA's built-in functionality
   */
  static async loadSaveState(
    mgbaEmulator: any,
    saveState: MGBASaveState
  ): Promise<void> {
    if (!mgbaEmulator || typeof mgbaEmulator.loadSaveState !== 'function') {
      throw new Error('mGBA emulator not available or save states not supported');
    }

    // First, restore the save state data to mGBA's file system
    await this.restoreSaveStateToMGBA(mgbaEmulator, saveState);

    // Load the save state in mGBA
    const success = mgbaEmulator.loadSaveState(saveState.slot);
    if (!success) {
      throw new Error(`Failed to load save state from slot ${saveState.slot}`);
    }
  }

  /**
   * Load all save states for a ROM from IndexedDB
   */
  static async loadSaveStates(romName: string): Promise<MGBASaveState[]> {
    await this.initializeDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.STORE_NAME], 'readonly');
      const store = transaction.objectStore(this.STORE_NAME);
      const index = store.index('romName');
      
      const request = index.getAll(romName);
      
      request.onsuccess = () => {
        const states = request.result.map(state => ({
          ...state,
          timestamp: new Date(state.timestamp),
          data: new Uint8Array(state.data)
        }));
        resolve(states);
      };
      
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Delete a save state
   */
  static async deleteSaveState(romName: string, slot: number): Promise<boolean> {
    await this.initializeDB();
    
    const id = this.generateId(romName, slot);

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.STORE_NAME], 'readwrite');
      const store = transaction.objectStore(this.STORE_NAME);
      
      const request = store.delete(id);
      
      request.onsuccess = () => resolve(true);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Clear all save states for a ROM
   */
  static async clearSaveStates(romName: string): Promise<void> {
    await this.initializeDB();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.STORE_NAME], 'readwrite');
      const store = transaction.objectStore(this.STORE_NAME);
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
  }

  /**
   * Get storage statistics
   */
  static async getStorageStats(romName: string): Promise<StorageStats> {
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
   * Export save states as downloadable file
   */
  static async exportSaveStates(romName: string): Promise<Blob> {
    const states = await this.loadSaveStates(romName);
    const exportData = {
      romName,
      exportDate: new Date().toISOString(),
      version: this.VERSION,
      emulatorType: 'mGBA',
      states: states.map(state => ({
        ...state,
        data: Array.from(state.data) // Convert Uint8Array for JSON
      }))
    };

    return new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json'
    });
  }

  /**
   * Import save states from file
   */
  static async importSaveStates(file: File, romName: string): Promise<number> {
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

          let importedCount = 0;
          for (const stateData of importData.states) {
            try {
              const state: MGBASaveState = {
                ...stateData,
                romName, // Override with current ROM name
                timestamp: new Date(stateData.timestamp),
                data: new Uint8Array(stateData.data),
                id: this.generateId(romName, stateData.slot)
              };
              
              await this.storeSaveState(state);
              importedCount++;
            } catch (error) {
              console.warn(`Failed to import save state slot ${stateData.slot}:`, error);
            }
          }
          
          resolve(importedCount);
        } catch (error) {
          reject(error);
        }
      };
      
      reader.onerror = () => reject(reader.error);
      reader.readAsText(file);
    });
  }

  /**
   * Restore all save state files to mGBA's file system
   * This must be called after FSInit() to ensure save states persist across reinitializations
   */
  static async restoreAllSaveStatesToMGBA(mgbaEmulator: any, romName: string): Promise<void> {
    if (!mgbaEmulator.FS) {
      throw new Error('mGBA file system not available');
    }

    try {
      const states = await this.loadSaveStates(romName);
      console.log(`🔄 Restoring ${states.length} save state files to mGBA file system`);
      
      for (const saveState of states) {
        const saveStatePath = `/saves/${this.getSaveStateName(saveState.romName, saveState.slot)}`;
        try {
          mgbaEmulator.FS.writeFile(saveStatePath, saveState.data);
          console.log(`✅ Restored save state file: ${saveStatePath}`);
        } catch (error) {
          console.warn(`Failed to restore save state file ${saveStatePath}:`, error);
        }
      }
    } catch (error) {
      console.warn('Failed to restore save state files:', error);
    }
  }

  /**
   * Set up real-time monitoring for all save states created during gameplay
   * This captures saves from hotkeys, auto-saves, and any other internal mGBA saves
   */
  static setupRealTimeMonitoring(mgbaEmulator: any, romName: string): void {
    if (!mgbaEmulator || typeof mgbaEmulator.addCoreCallbacks !== 'function') {
      console.warn('mGBA real-time monitoring not available - callbacks not supported');
      return;
    }

    const callbacks = {
      // Monitor for battery saves (in-game saves)
      saveDataUpdatedCallback: () => {
        console.log('🔋 Battery save detected - capturing...');
        this.captureBatterySave(mgbaEmulator, romName);
      },

      // Monitor for auto-saves created by mGBA
      autoSaveStateCaptured: () => {
        console.log('⏰ Auto-save state detected - capturing...');
        this.captureAutoSave(mgbaEmulator, romName);
      },

      // Monitor for auto-save loads
      autoSaveStateLoaded: () => {
        console.log('📂 Auto-save state loaded');
      },

      // Frame-based monitoring for hotkey saves (fallback detection)
      videoFrameEndedCallback: this.createFrameMonitor(mgbaEmulator, romName)
    };

    try {
      mgbaEmulator.addCoreCallbacks(callbacks);
      console.log('✅ Real-time save monitoring enabled');
    } catch (error) {
      console.warn('Failed to set up real-time monitoring:', error);
    }
  }

  /**
   * Capture battery saves (in-game saves) when they occur
   */
  private static async captureBatterySave(mgbaEmulator: any, romName: string): Promise<void> {
    try {
      // Battery saves are stored as .sav files, not save states
      // We can create a special save state to preserve the battery save moment
      if (typeof mgbaEmulator.createSaveState === 'function') {
        const slot = 9; // Use slot 9 for auto-captured battery saves
        const success = mgbaEmulator.createSaveState(slot);
        
        if (success) {
          const saveStateData = mgbaEmulator.getSaveState(this.getSaveStateName(romName, slot));
          if (saveStateData && saveStateData.length > 0) {
            const autoSave: MGBASaveState = {
              id: `${romName}-battery-${Date.now()}`,
              name: 'Battery Save (Auto-captured)',
              timestamp: new Date(),
              romName,
              data: saveStateData,
              size: saveStateData.length,
              version: this.VERSION,
              slot: slot
            };
            
            await this.storeSaveState(autoSave);
            console.log('💾 Battery save captured automatically');
          }
        }
      }
    } catch (error) {
      console.warn('Failed to capture battery save:', error);
    }
  }

  /**
   * Capture auto-saves created by mGBA
   */
  private static async captureAutoSave(mgbaEmulator: any, romName: string): Promise<void> {
    try {
      // Try to get mGBA's auto-save if available
      if (typeof mgbaEmulator.getAutoSaveState === 'function') {
        const autoSaveData = mgbaEmulator.getAutoSaveState();
        if (autoSaveData && autoSaveData.data) {
          const autoSave: MGBASaveState = {
            id: `${romName}-auto-${Date.now()}`,
            name: 'Auto Save (mGBA)',
            timestamp: new Date(),
            romName,
            data: autoSaveData.data,
            size: autoSaveData.data.length,
            version: this.VERSION,
            slot: 8 // Use slot 8 for auto-saves
          };
          
          await this.storeSaveState(autoSave);
          console.log('🤖 Auto-save captured automatically');
        }
      }
    } catch (error) {
      console.warn('Failed to capture auto-save:', error);
    }
  }

  /**
   * Create a frame monitor for detecting hotkey saves (fallback method)
   */
  private static createFrameMonitor(mgbaEmulator: any, romName: string) {
    let lastSaveCheck = Date.now();
    let knownSaveStates = new Set<string>();
    
    // Initialize known save states
    for (let slot = 0; slot < 10; slot++) {
      try {
        const saveStateName = this.getSaveStateName(romName, slot);
        const exists = mgbaEmulator.FS?.readFile(`/saves/${saveStateName}`);
        if (exists) {
          knownSaveStates.add(`slot-${slot}`);
        }
      } catch (error) {
        // File doesn't exist, ignore
      }
    }

    return () => {
      const now = Date.now();
      
      // Check for new save states every 500ms (not every frame for performance)
      if (now - lastSaveCheck < 500) return;
      lastSaveCheck = now;

      // Check each slot for new save states
      for (let slot = 0; slot < 10; slot++) {
        try {
          const saveStateName = this.getSaveStateName(romName, slot);
          const slotKey = `slot-${slot}`;
          
          const saveStateData = mgbaEmulator.FS?.readFile(`/saves/${saveStateName}`);
          const hasData = saveStateData && saveStateData.length > 0;
          
          if (hasData && !knownSaveStates.has(slotKey)) {
            // New save state detected!
            knownSaveStates.add(slotKey);
            this.captureHotkeySave(mgbaEmulator, romName, slot, saveStateData);
          } else if (!hasData && knownSaveStates.has(slotKey)) {
            // Save state was deleted
            knownSaveStates.delete(slotKey);
          }
        } catch (error) {
          // Ignore read errors
        }
      }
    };
  }

  /**
   * Capture save states created via hotkeys
   */
  private static async captureHotkeySave(_mgbaEmulator: any, romName: string, slot: number, saveStateData: Uint8Array): Promise<void> {
    try {
      const hotkeySave: MGBASaveState = {
        id: `${romName}-hotkey-${slot}-${Date.now()}`,
        name: `Hotkey Save (Slot ${slot})`,
        timestamp: new Date(),
        romName,
        data: saveStateData,
        size: saveStateData.length,
        version: this.VERSION,
        slot: slot
      };
      
      await this.storeSaveState(hotkeySave);
      console.log(`⌨️ Hotkey save captured automatically (Slot ${slot})`);
    } catch (error) {
      console.warn(`Failed to capture hotkey save for slot ${slot}:`, error);
    }
  }

  /**
   * Auto-restore the most recent save state for a ROM
   */
  static async autoRestoreMostRecent(mgbaEmulator: any, romName: string): Promise<boolean> {
    try {
      const states = await this.loadSaveStates(romName);
      if (states.length === 0) return false;

      // Find the most recent save state
      const mostRecent = states.reduce((latest, current) => 
        current.timestamp > latest.timestamp ? current : latest
      );

      await this.loadSaveState(mgbaEmulator, mostRecent);
      console.log(`Auto-restored save state: ${mostRecent.name} from ${mostRecent.timestamp}`);
      return true;
    } catch (error) {
      console.warn('Failed to auto-restore save state:', error);
      return false;
    }
  }

  // Private helper methods

  private static generateId(romName: string, slot: number): string {
    return `${romName}-slot-${slot}`;
  }

  private static getSaveStateName(romName: string, slot: number): string {
    const baseName = romName.replace(/\.[^/.]+$/, ''); // Remove extension
    return `${baseName}.ss${slot}`;
  }

  private static async storeSaveState(saveState: MGBASaveState): Promise<void> {
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.STORE_NAME], 'readwrite');
      const store = transaction.objectStore(this.STORE_NAME);
      
      const request = store.put({
        ...saveState,
        timestamp: saveState.timestamp.toISOString(),
        data: Array.from(saveState.data) // Convert for storage
      });
      
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  private static async restoreSaveStateToMGBA(mgbaEmulator: any, saveState: MGBASaveState): Promise<void> {
    if (!mgbaEmulator.FS) {
      throw new Error('mGBA file system not available');
    }

    const saveStatePath = `/saves/${this.getSaveStateName(saveState.romName, saveState.slot)}`;
    
    try {
      mgbaEmulator.FS.writeFile(saveStatePath, saveState.data);
    } catch (error) {
      throw new Error(`Failed to write save state to mGBA file system: ${error}`);
    }
  }
}