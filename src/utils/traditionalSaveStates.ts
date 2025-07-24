/**
 * Traditional save state system using emulator's built-in freeze/defrost functionality
 * Captures the complete emulator state as binary data and saves it as files
 */

export interface TraditionalSaveState {
  id: string;
  name: string;
  timestamp: Date;
  screenshot?: string;
  romName: string;
  data: ArrayBuffer; // Binary save state data
  size: number;
  version: string;
}

export class TraditionalSaveStateManager {
  private static readonly STORAGE_PREFIX = 'gba_traditional_saves_';
  private static readonly VERSION = '1.0';
  private static readonly MAX_SAVE_STATES = 100;

  /**
   * Create a traditional save state using emulator's freeze method
   */
  static async createSaveState(
    emulator: any,
    romName: string,
    screenshot?: string,
    name?: string
  ): Promise<TraditionalSaveState> {
    if (!emulator || typeof emulator.freeze !== 'function') {
      throw new Error('Emulator does not support traditional save states');
    }

    try {
      // Capture the emulator state using freeze
      const saveData = emulator.freeze();
      
      if (!saveData || !(saveData instanceof ArrayBuffer)) {
        throw new Error('Invalid save state data received from emulator');
      }

      const states = this.loadSaveStates(romName);
      
      const newState: TraditionalSaveState = {
        id: this.generateId(),
        name: name || `Save ${states.length + 1}`,
        timestamp: new Date(),
        screenshot,
        romName,
        data: saveData,
        size: saveData.byteLength,
        version: this.VERSION
      };

      const updatedStates = [...states, newState];
      this.saveSaveStates(romName, updatedStates);

      return newState;
    } catch (error) {
      throw new Error(`Failed to create traditional save state: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Load a traditional save state using emulator's defrost method
   */
  static async loadSaveState(emulator: any, saveState: TraditionalSaveState): Promise<void> {
    if (!emulator || typeof emulator.defrost !== 'function') {
      throw new Error('Emulator does not support traditional save states');
    }

    if (!saveState.data || !(saveState.data instanceof ArrayBuffer)) {
      throw new Error('Invalid save state data format');
    }

    try {
      emulator.defrost(saveState.data);
    } catch (error) {
      throw new Error(`Failed to load traditional save state: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Load all traditional save states for a ROM
   */
  static loadSaveStates(romName: string): TraditionalSaveState[] {
    try {
      const key = this.getStorageKey(romName);
      const saved = localStorage.getItem(key);
      
      if (!saved) return [];

      const parsed = JSON.parse(saved);
      
      if (!Array.isArray(parsed)) {
        console.warn('Invalid save state format, returning empty array');
        return [];
      }

      return parsed.map((state: any) => ({
        ...state,
        timestamp: new Date(state.timestamp),
        data: new Uint8Array(state.data).buffer // Convert back to ArrayBuffer
      }));
    } catch (error) {
      console.error('Failed to load traditional save states:', error);
      return [];
    }
  }

  /**
   * Save traditional save states to local storage
   */
  private static saveSaveStates(romName: string, states: TraditionalSaveState[]): void {
    try {
      // Limit number of save states
      if (states.length > this.MAX_SAVE_STATES) {
        states = states.slice(-this.MAX_SAVE_STATES);
      }

      const serializable = states.map(state => ({
        ...state,
        timestamp: state.timestamp.toISOString(),
        data: Array.from(new Uint8Array(state.data)), // Convert ArrayBuffer to array
        version: this.VERSION
      }));

      const key = this.getStorageKey(romName);
      const data = JSON.stringify(serializable);
      
      // Check storage size
      const estimatedSize = new Blob([data]).size;
      if (estimatedSize > 10 * 1024 * 1024) { // 10MB limit for traditional saves
        console.warn('Traditional save states approaching storage limit');
        this.handleStorageQuotaExceeded(romName, states);
        return;
      }

      localStorage.setItem(key, data);
    } catch (error) {
      console.error('Failed to save traditional save states:', error);
      
      if (error instanceof DOMException && error.name === 'QuotaExceededError') {
        this.handleStorageQuotaExceeded(romName, states);
      }
    }
  }

  /**
   * Handle storage quota exceeded by removing oldest saves
   */
  private static handleStorageQuotaExceeded(romName: string, states: TraditionalSaveState[]): void {
    console.warn('Storage quota exceeded, removing oldest traditional save states');
    
    // Remove oldest 25% of saves
    const removeCount = Math.max(1, Math.floor(states.length * 0.25));
    const reducedStates = states.slice(removeCount);
    
    try {
      const serializable = reducedStates.map(state => ({
        ...state,
        timestamp: state.timestamp.toISOString(),
        data: Array.from(new Uint8Array(state.data))
      }));
      
      localStorage.setItem(this.getStorageKey(romName), JSON.stringify(serializable));
    } catch (retryError) {
      console.error('Failed to save even with reduced traditional states:', retryError);
    }
  }

  /**
   * Delete a traditional save state
   */
  static deleteSaveState(romName: string, stateId: string): boolean {
    const states = this.loadSaveStates(romName);
    const filteredStates = states.filter(state => state.id !== stateId);
    
    if (filteredStates.length === states.length) {
      return false;
    }

    this.saveSaveStates(romName, filteredStates);
    return true;
  }

  /**
   * Update save state metadata
   */
  static updateSaveState(
    romName: string,
    stateId: string,
    updates: Partial<Omit<TraditionalSaveState, 'data' | 'size'>>
  ): boolean {
    const states = this.loadSaveStates(romName);
    const stateIndex = states.findIndex(state => state.id === stateId);
    
    if (stateIndex === -1) return false;

    states[stateIndex] = { ...states[stateIndex], ...updates };
    this.saveSaveStates(romName, states);
    
    return true;
  }

  /**
   * Export traditional save states as downloadable file
   */
  static exportSaveStates(romName: string): Blob {
    const states = this.loadSaveStates(romName);
    const exportData = {
      romName,
      exportDate: new Date().toISOString(),
      version: this.VERSION,
      storageType: 'traditional',
      states: states.map(state => ({
        ...state,
        data: Array.from(new Uint8Array(state.data)) // Convert ArrayBuffer for JSON
      }))
    };

    return new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json'
    });
  }

  /**
   * Import traditional save states from file
   */
  static importSaveStates(file: File, romName: string): Promise<number> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        try {
          const importData = JSON.parse(e.target?.result as string);
          
          if (!importData.states || !Array.isArray(importData.states)) {
            reject(new Error('Invalid import format'));
            return;
          }

          const importedStates: TraditionalSaveState[] = importData.states.map((state: any) => ({
            ...state,
            timestamp: new Date(state.timestamp),
            data: new Uint8Array(state.data).buffer,
            romName
          }));

          const existingStates = this.loadSaveStates(romName);
          const mergedStates = [...existingStates, ...importedStates];
          
          // Remove duplicates based on timestamp
          const uniqueStates = mergedStates.filter((state, index, self) =>
            index === self.findIndex(s => 
              s.timestamp.getTime() === state.timestamp.getTime()
            )
          );

          this.saveSaveStates(romName, uniqueStates);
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
   * Download a save state as a standalone file
   */
  static downloadSaveState(saveState: TraditionalSaveState): void {
    const blob = new Blob([saveState.data], {
      type: 'application/octet-stream'
    });
    
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${saveState.romName}_save_${saveState.name}_${saveState.timestamp.getTime()}.gba_state`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  /**
   * Load a save state from a file
   */
  static loadSaveStateFromFile(file: File, romName: string): Promise<TraditionalSaveState> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        try {
          const data = e.target?.result as ArrayBuffer;
          
          const saveState: TraditionalSaveState = {
            id: this.generateId(),
            name: file.name.replace(/\.gba_state$/, ''),
            timestamp: new Date(),
            romName,
            data,
            size: data.byteLength,
            version: this.VERSION
          };
          
          resolve(saveState);
        } catch (error) {
          reject(error);
        }
      };
      
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsArrayBuffer(file);
    });
  }

  /**
   * Get storage usage statistics
   */
  static getStorageStats(romName: string): {
    count: number;
    totalSize: number;
    oldestSave: Date | null;
    newestSave: Date | null;
  } {
    const states = this.loadSaveStates(romName);
    
    if (states.length === 0) {
      return { count: 0, totalSize: 0, oldestSave: null, newestSave: null };
    }

    const totalSize = states.reduce((sum, state) => sum + state.size, 0);
    const timestamps = states.map(s => s.timestamp);
    
    return {
      count: states.length,
      totalSize,
      oldestSave: new Date(Math.min(...timestamps.map(t => t.getTime()))),
      newestSave: new Date(Math.max(...timestamps.map(t => t.getTime())))
    };
  }

  /**
   * Clear all traditional save states for a ROM
   */
  static clearSaveStates(romName: string): void {
    const key = this.getStorageKey(romName);
    localStorage.removeItem(key);
  }

  /**
   * Get storage key for a ROM
   */
  private static getStorageKey(romName: string): string {
    return `${this.STORAGE_PREFIX}${romName}`;
  }

  /**
   * Generate unique ID for save states
   */
  private static generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Save SRAM data to local storage
   */
  static saveSRAM(romName: string, emulator: any): void {
    if (emulator && emulator.mmu && emulator.mmu.sram) {
      const sram = new Uint8Array(emulator.mmu.sram);
      if (sram.length > 0) {
        const key = `${this.STORAGE_PREFIX}${romName}_sram`;
        localStorage.setItem(key, JSON.stringify(Array.from(sram)));
      }
    }
  }

  /**
   * Load SRAM data from local storage
   */
  static loadSRAM(romName: string, emulator: any): void {
    if (emulator && emulator.mmu && emulator.mmu.sram) {
      const key = `${this.STORAGE_PREFIX}${romName}_sram`;
      const savedSram = localStorage.getItem(key);
      if (savedSram) {
        const sram = new Uint8Array(JSON.parse(savedSram));
        emulator.mmu.sram.set(sram);
      }
    }
  }
}
