/**
 * Utility functions for managing save states with enhanced features
 * Now supports both manual save states and traditional save state data
 */

import { ManualSaveStateManager, ManualSaveState } from './manualSaveStates';

export interface SaveStateMetadata {
  id: string;
  name: string;
  timestamp: Date;
  screenshot?: string;
  romName: string;
  size: number;
  version: string;
  isManual?: boolean; // Flag to indicate if this is a manual save state
}

export interface SaveState extends SaveStateMetadata {
  data: ArrayBuffer | string; // ArrayBuffer for traditional, string for manual save states
}

export class SaveStateManager {
  private static readonly STORAGE_PREFIX = 'gba_saves_';
  private static readonly VERSION = '1.0';
  private static readonly MAX_SAVE_STATES = 50;
  private static readonly COMPRESSION_ENABLED = true;

  /**
   * Get the storage key for a specific ROM
   */
  private static getStorageKey(romName: string): string {
    return `${this.STORAGE_PREFIX}${romName}`;
  }

  /**
   * Load all save states for a ROM
   */
  static loadSaveStates(romName: string): SaveState[] {
    try {
      const key = this.getStorageKey(romName);
      const saved = localStorage.getItem(key);
      
      if (!saved) return [];

      const parsed = JSON.parse(saved);
      
      // Validate and migrate old formats
      if (!Array.isArray(parsed)) {
        console.warn('Invalid save state format, returning empty array');
        return [];
      }

      return parsed.map((state: any) => ({
        ...state,
        timestamp: new Date(state.timestamp),
        data: state.isManual 
          ? state.data // Keep string data as-is for manual save states
          : new Uint8Array(state.data).buffer // Convert to ArrayBuffer for traditional save states
      }));
    } catch (error) {
      console.error('Failed to load save states:', error);
      return [];
    }
  }

  /**
   * Save save states to local storage with compression and validation
   */
  static saveSaveStates(romName: string, states: SaveState[]): void {
    try {
      // Limit number of save states
      if (states.length > this.MAX_SAVE_STATES) {
        states = states.slice(-this.MAX_SAVE_STATES);
      }

      const serializable = states.map(state => {
        const dataToSerialize = state.isManual 
          ? state.data // Keep string data as-is for manual save states
          : Array.from(new Uint8Array(state.data as ArrayBuffer)); // Convert ArrayBuffer for traditional save states
        
        return {
          ...state,
          timestamp: state.timestamp.toISOString(),
          data: dataToSerialize,
          version: this.VERSION
        };
      });

      const key = this.getStorageKey(romName);
      const data = JSON.stringify(serializable);
      
      // Check storage quota
      const estimatedSize = new Blob([data]).size;
      if (estimatedSize > 5 * 1024 * 1024) { // 5MB limit
        console.warn('Save states approaching storage limit');
      }

      localStorage.setItem(key, data);
    } catch (error) {
      console.error('Failed to save save states:', error);
      
      // Handle quota exceeded
      if (error instanceof DOMException && error.name === 'QuotaExceededError') {
        this.handleStorageQuotaExceeded(romName, states);
      }
    }
  }

  /**
   * Handle storage quota exceeded by removing oldest saves
   */
  private static handleStorageQuotaExceeded(romName: string, states: SaveState[]): void {
    console.warn('Storage quota exceeded, removing oldest save states');
    
    // Remove oldest 25% of saves
    const removeCount = Math.max(1, Math.floor(states.length * 0.25));
    const reducedStates = states.slice(removeCount);
    
    // Try saving reduced set
    try {
      const serializable = reducedStates.map(state => {
        const dataToSerialize = state.isManual 
          ? state.data 
          : Array.from(new Uint8Array(state.data as ArrayBuffer));
        
        return {
          ...state,
          timestamp: state.timestamp.toISOString(),
          data: dataToSerialize
        };
      });
      
      localStorage.setItem(this.getStorageKey(romName), JSON.stringify(serializable));
    } catch (retryError) {
      console.error('Failed to save even with reduced states:', retryError);
    }
  }

  /**
   * Create a new save state with metadata
   */
  static createSaveState(
    romName: string,
    data: ArrayBuffer,
    screenshot?: string,
    name?: string
  ): SaveState {
    const states = this.loadSaveStates(romName);
    const newState: SaveState = {
      id: this.generateId(),
      name: name || `Save ${states.length + 1}`,
      timestamp: new Date(),
      screenshot,
      romName,
      data,
      size: data.byteLength,
      version: this.VERSION,
      isManual: false
    };

    const updatedStates = [...states, newState];
    this.saveSaveStates(romName, updatedStates);

    return newState;
  }

  /**
   * Create a manual save state using the emulator's internal state
   */
  static async createManualSaveState(
    emulator: any,
    romName: string,
    screenshot?: string,
    name?: string
  ): Promise<SaveState> {
    if (!ManualSaveStateManager.isEmulatorCompatible(emulator)) {
      throw new Error('Emulator does not support manual save states');
    }

    const manualSaveState = await ManualSaveStateManager.createSaveState(emulator, romName);
    const serializedData = JSON.stringify(manualSaveState);
    
    // CRITICAL: Validate serialization integrity
    try {
      const deserialized = JSON.parse(serializedData);
      if (!ManualSaveStateManager.validateSaveState(deserialized)) {
        throw new Error('Save state failed validation after serialization');
      }
      
      // Check for data corruption during JSON round-trip
      if (deserialized.timestamp !== manualSaveState.timestamp) {
        throw new Error('Timestamp corrupted during serialization');
      }
      
      if (deserialized.version !== manualSaveState.version) {
        throw new Error('Version corrupted during serialization');
      }
      
      // Validate critical arrays maintained their length
      if (deserialized.cpu?.registers?.length !== manualSaveState.cpu?.registers?.length) {
        throw new Error('CPU registers corrupted during serialization');
      }
      
      if (deserialized.memory?.externalRAM?.length !== manualSaveState.memory?.externalRAM?.length) {
        throw new Error('External RAM corrupted during serialization');
      }
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new Error(`Save state serialization validation failed: ${errorMessage}`);
    }
    
    const states = this.loadSaveStates(romName);
    const newState: SaveState = {
      id: this.generateId(),
      name: name || `Save ${states.length + 1}`,
      timestamp: new Date(),
      screenshot,
      romName,
      data: serializedData,
      size: serializedData.length,
      version: this.VERSION,
      isManual: true
    };

    const updatedStates = [...states, newState];
    this.saveSaveStates(romName, updatedStates);
    return newState;
  }

  /**
   * Load a manual save state into the emulator
   */
  static async loadManualSaveState(emulator: any, saveState: SaveState): Promise<void> {
    if (!saveState.isManual) {
      throw new Error('This is not a manual save state');
    }

    if (typeof saveState.data !== 'string') {
      throw new Error('Invalid manual save state data format');
    }

    // CRITICAL: Enhanced validation of save state before restoration
    let manualSaveState: ManualSaveState;
    try {
      // Pre-validate JSON string format
      if (typeof saveState.data !== 'string' || saveState.data.length === 0) {
        throw new Error('Save state data is not a valid string');
      }
      
      // Check for obvious JSON corruption
      if (!saveState.data.startsWith('{') || !saveState.data.endsWith('}')) {
        throw new Error('Save state data does not appear to be valid JSON');
      }
      
      // Attempt parsing with detailed error handling
      try {
        manualSaveState = JSON.parse(saveState.data);
      } catch (parseError) {
        if (parseError instanceof SyntaxError) {
          throw new Error(`Save state JSON is corrupted: ${parseError.message}`);
        }
        const errorMessage = parseError instanceof Error ? parseError.message : String(parseError);
        throw new Error(`JSON parsing failed: ${errorMessage}`);
      }
      
      // CRITICAL: Immediate post-parse validation
      if (!manualSaveState || typeof manualSaveState !== 'object') {
        throw new Error('Parsed save state is not a valid object');
      }
      
      // Check for null or undefined critical fields that could cause crashes
      if (!manualSaveState.cpu) {
        throw new Error('Save state missing CPU data - file may be corrupted');
      }
      
      if (!manualSaveState.memory) {
        throw new Error('Save state missing memory data - file may be corrupted');
      }
      
      if (!manualSaveState.system) {
        throw new Error('Save state missing system data - file may be corrupted');
      }
      
      // Validate array integrity for crash-prone components
      if (manualSaveState.cpu.registers && !Array.isArray(manualSaveState.cpu.registers)) {
        throw new Error('CPU registers data is corrupted');
      }
      
      if (manualSaveState.memory.externalRAM && !Array.isArray(manualSaveState.memory.externalRAM)) {
        throw new Error('External RAM data is corrupted');
      }
      
      if (manualSaveState.memory.internalRAM && !Array.isArray(manualSaveState.memory.internalRAM)) {
        throw new Error('Internal RAM data is corrupted');
      }
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to parse save state data: ${errorMessage}`);
    }

    // Validate save state structure and integrity
    if (!ManualSaveStateManager.validateSaveState(manualSaveState)) {
      throw new Error('Save state failed validation - data may be corrupted');
    }

    // Additional integrity checks
    if (!manualSaveState.cpu || !manualSaveState.memory || !manualSaveState.system) {
      throw new Error('Save state is missing critical components');
    }

    if (!ManualSaveStateManager.isEmulatorCompatible(emulator)) {
      throw new Error('Current emulator is not compatible with this save state');
    }

    // Proceed with restoration
    await ManualSaveStateManager.restoreSaveState(emulator, manualSaveState);
  }

  /**
   * Load a specific save state
   */
  static getSaveState(romName: string, stateId: string): SaveState | undefined {
    const states = this.loadSaveStates(romName);
    return states.find(state => state.id === stateId);
  }

  /**
   * Delete a save state
   */
  static deleteSaveState(romName: string, stateId: string): boolean {
    const states = this.loadSaveStates(romName);
    const filteredStates = states.filter(state => state.id !== stateId);
    
    if (filteredStates.length === states.length) {
      return false; // State not found
    }

    this.saveSaveStates(romName, filteredStates);
    return true;
  }

  /**
   * Update save state metadata
   */
  static updateSaveState(romName: string, stateId: string, updates: Partial<SaveStateMetadata>): boolean {
    const states = this.loadSaveStates(romName);
    const stateIndex = states.findIndex(state => state.id === stateId);
    
    if (stateIndex === -1) return false;

    states[stateIndex] = { ...states[stateIndex], ...updates };
    this.saveSaveStates(romName, states);
    
    return true;
  }

  /**
   * Export save states as downloadable file
   */
  static exportSaveStates(romName: string): Blob {
    const states = this.loadSaveStates(romName);
    const exportData = {
      romName,
      exportDate: new Date().toISOString(),
      version: this.VERSION,
      states: states.map(state => {
        const dataToExport = state.isManual 
          ? state.data 
          : Array.from(new Uint8Array(state.data as ArrayBuffer));
        
        return {
          ...state,
          data: dataToExport
        };
      })
    };

    return new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json'
    });
  }

  /**
   * Import save states from file
   */
  static importSaveStates(file: File, romName: string): Promise<number> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        try {
          const importData = JSON.parse(e.target?.result as string);
          
          // Validate import format
          if (!importData.states || !Array.isArray(importData.states)) {
            reject(new Error('Invalid import format'));
            return;
          }

          const importedStates: SaveState[] = importData.states.map((state: any) => ({
            ...state,
            timestamp: new Date(state.timestamp),
            data: new Uint8Array(state.data).buffer,
            romName // Ensure ROM name matches current ROM
          }));

          const existingStates = this.loadSaveStates(romName);
          const mergedStates = [...existingStates, ...importedStates];
          
          // Remove duplicates based on timestamp and data
          const uniqueStates = mergedStates.filter((state, index, self) =>
            index === self.findIndex(s => 
              s.timestamp.getTime() === state.timestamp.getTime() && 
              this.compareData(s.data, state.data)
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
   * Compare two data arrays for equality
   */
  private static compareData(data1: ArrayBuffer | string, data2: ArrayBuffer | string): boolean {
    if (typeof data1 === 'string' && typeof data2 === 'string') {
      return data1 === data2;
    }
    
    if (data1 instanceof ArrayBuffer && data2 instanceof ArrayBuffer) {
      const arr1 = new Uint8Array(data1);
      const arr2 = new Uint8Array(data2);
      
      if (arr1.length !== arr2.length) return false;
      
      for (let i = 0; i < arr1.length; i++) {
        if (arr1[i] !== arr2[i]) return false;
      }
      
      return true;
    }
    
    return false;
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
   * Clear all save states for a ROM
   */
  static clearSaveStates(romName: string): void {
    const key = this.getStorageKey(romName);
    localStorage.removeItem(key);
  }

  /**
   * Generate unique ID for save states
   */
  private static generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get all ROMs with save states
   */
  static getROMSWithSaveStates(): string[] {
    const roms: string[] = [];
    
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(this.STORAGE_PREFIX)) {
        const romName = key.substring(this.STORAGE_PREFIX.length);
        if (this.loadSaveStates(romName).length > 0) {
          roms.push(romName);
        }
      }
    }
    
    return roms;
  }
}

/**
 * Compression utilities for save states
 */
export class SaveStateCompressor {
  /**
   * Simple compression for save state data
   */
  static compress(data: ArrayBuffer): ArrayBuffer {
    // For now, return as-is - could implement LZ compression later
    return data;
  }

  /**
   * Decompress save state data
   */
  static decompress(data: ArrayBuffer): ArrayBuffer {
    // For now, return as-is - would match compression implementation
    return data;
  }
}
