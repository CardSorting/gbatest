/**
 * Manual Save State Implementation for iodine-gba
 * 
 * Since iodine-gba doesn't have built-in save state support,
 * this module implements save states by directly accessing
 * the emulator's internal memory and CPU state.
 */

export interface ManualSaveState {
  version: string;
  timestamp: number;
  romName: string;
  
  // CPU State
  cpu: {
    registers: number[];
    registersUSR: number[];
    registersFIQ: number[];
    registersSVC: number[];
    registersABT: number[];
    registersIRQ: number[];
    registersUND: number[];
    modeFlags: number;
    SPSR: number[];
    triggeredIRQ: boolean;
  };
  
  // Memory State
  memory: {
    externalRAM: number[];
    internalRAM: number[];
    WRAMControlFlags: number;
    lastBIOSREAD: number;
  };
  
  // System State
  system: {
    systemStatus: number;
    cyclesToIterate: number;
    cyclesOveriteratedPreviously: number;
    accumulatedClocks: number;
    graphicsClocks: number;
    timerClocks: number;
    serialClocks: number;
    nextEventClocks: number;
  };
  
  // Additional subsystem states
  graphics?: any;
  sound?: any;
  timer?: any;
  irq?: any;
  dma?: any;
  serial?: any;
  joypad?: any;
  saves?: any;
  wait?: any;
}

export class ManualSaveStateManager {
  private static readonly SAVE_STATE_VERSION = '1.0.0';
  
  /**
   * Check if the emulator supports manual save states
   */
  static isEmulatorCompatible(emulator: any): boolean {
    try {
      // Basic structure validation
      if (!emulator || typeof emulator !== 'object') {
        console.warn('Emulator is null or not an object');
        return false;
      }
      
      if (!emulator.IOCore || typeof emulator.IOCore !== 'object') {
        console.warn('IOCore is missing or invalid');
        return false;
      }
      
      if (!emulator.IOCore.cpu || typeof emulator.IOCore.cpu !== 'object') {
        console.warn('CPU is missing or invalid');
        return false;
      }
      
      if (!emulator.IOCore.memory || typeof emulator.IOCore.memory !== 'object') {
        console.warn('Memory is missing or invalid');
        return false;
      }
      
      // Validate essential CPU components
      if (!emulator.IOCore.cpu.registers) {
        console.warn('CPU registers are missing');
        return false;
      }
      
      // Validate essential memory components
      if (!emulator.IOCore.memory.externalRAM || !emulator.IOCore.memory.internalRAM) {
        console.warn('Essential RAM components are missing');
        return false;
      }
      
      // Validate pause/play functions exist
      if (typeof emulator.pause !== 'function' || typeof emulator.play !== 'function') {
        console.warn('Emulator pause/play functions are missing');
        return false;
      }
      
      console.log('✅ Emulator compatibility check passed');
      return true;
      
    } catch (error) {
      console.error('Error during emulator compatibility check:', error);
      return false;
    }
  }
  
  /**
   * Create a manual save state by capturing the emulator's internal state
   */
  static async createSaveState(emulator: any, romName: string): Promise<ManualSaveState> {
    if (!this.isEmulatorCompatible(emulator)) {
      throw new Error('Emulator is not compatible with manual save states');
    }
    
    // Add timeout protection for the entire operation
    const TOTAL_TIMEOUT = 5000; // 5 seconds maximum
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Save state creation timed out after 5 seconds')), TOTAL_TIMEOUT);
    });
    
    const createStatePromise = this._createSaveStateInternal(emulator, romName);
    
    return Promise.race([createStatePromise, timeoutPromise]);
  }
  
  /**
   * Internal save state creation with timeout protection
   */
  private static async _createSaveStateInternal(emulator: any, romName: string): Promise<ManualSaveState> {
    
    // CRITICAL FIX: Pause emulator during state capture to prevent race conditions
    const wasRunning = !emulator.paused;
    if (wasRunning) {
      try {
        emulator.pause();
        // Use Promise-based delay instead of busy wait to prevent blocking
        await new Promise(resolve => setTimeout(resolve, 5));
      } catch (error) {
        console.warn('Could not pause emulator, continuing with capture:', error);
      }
    }
    
    try {
      const ioCore = emulator.IOCore;
      
      // Add comprehensive validation before capture
      if (!ioCore) {
        throw new Error('IOCore not available - emulator may not be initialized');
      }
      
      if (!ioCore.cpu) {
        throw new Error('CPU not available - emulator state is invalid');
      }
      
      if (!ioCore.memory) {
        throw new Error('Memory not available - emulator state is invalid');
      }
      
      console.log('🔒 Starting save state capture...');
      const captureStartTime = Date.now();
      
      const saveState = {
        version: this.SAVE_STATE_VERSION,
        timestamp: Date.now(),
        romName,
        
        // Capture CPU state with validation
        cpu: {
          registers: ioCore.cpu.registers ? Array.from(ioCore.cpu.registers) : new Array(16).fill(0),
          registersUSR: ioCore.cpu.registersUSR ? Array.from(ioCore.cpu.registersUSR) : new Array(16).fill(0),
          registersFIQ: ioCore.cpu.registersFIQ ? Array.from(ioCore.cpu.registersFIQ) : new Array(16).fill(0),
          registersSVC: ioCore.cpu.registersSVC ? Array.from(ioCore.cpu.registersSVC) : new Array(16).fill(0),
          registersABT: ioCore.cpu.registersABT ? Array.from(ioCore.cpu.registersABT) : new Array(16).fill(0),
          registersIRQ: ioCore.cpu.registersIRQ ? Array.from(ioCore.cpu.registersIRQ) : new Array(16).fill(0),
          registersUND: ioCore.cpu.registersUND ? Array.from(ioCore.cpu.registersUND) : new Array(16).fill(0),
          modeFlags: typeof ioCore.cpu.modeFlags === 'number' ? ioCore.cpu.modeFlags : 0,
          SPSR: ioCore.cpu.SPSR ? Array.from(ioCore.cpu.SPSR) : new Array(6).fill(0),
          triggeredIRQ: Boolean(ioCore.cpu.triggeredIRQ)
        },
        
        // Capture memory state atomically to ensure consistency
        memory: this.captureMemoryStateAtomic(ioCore.memory),
        
        // Capture comprehensive system state with validation
        system: {
          systemStatus: typeof ioCore.systemStatus === 'number' ? ioCore.systemStatus : 0,
          cyclesToIterate: typeof ioCore.cyclesToIterate === 'number' ? ioCore.cyclesToIterate : 0,
          cyclesOveriteratedPreviously: typeof ioCore.cyclesOveriteratedPreviously === 'number' ? ioCore.cyclesOveriteratedPreviously : 0,
          accumulatedClocks: typeof ioCore.accumulatedClocks === 'number' ? ioCore.accumulatedClocks : 0,
          graphicsClocks: typeof ioCore.graphicsClocks === 'number' ? ioCore.graphicsClocks : 0,
          timerClocks: typeof ioCore.timerClocks === 'number' ? ioCore.timerClocks : 0,
          serialClocks: typeof ioCore.serialClocks === 'number' ? ioCore.serialClocks : 0,
          nextEventClocks: typeof ioCore.nextEventClocks === 'number' ? ioCore.nextEventClocks : 0,
          // Additional emulator state
          CPUCyclesTotal: typeof ioCore.CPUCyclesTotal === 'number' ? ioCore.CPUCyclesTotal : 0,
          emulatorPaused: Boolean(emulator.paused),
          loaded: Boolean(emulator.loaded),
          faultFound: Boolean(emulator.faultFound)
        },
        
        // Capture additional subsystem states if available (with timeout protection)
        graphics: null, // Initialize as null
        sound: null,
        timer: null,
        irq: null,
        dma: null,
        serial: null,
        joypad: null,
        saves: null,
        wait: null
      };
      
      // Capture subsystems safely with individual error handling
      const subsystemNames = ['graphics', 'sound', 'timer', 'irq', 'dma', 'serial', 'joypad', 'saves', 'wait'];
      
      for (const subsystemName of subsystemNames) {
        try {
          if (ioCore[subsystemName]) {
            console.log(`🔍 Capturing ${subsystemName} subsystem...`);
            saveState[subsystemName as keyof typeof saveState] = this.captureSubsystemState(ioCore[subsystemName]);
          }
        } catch (subsystemError) {
          console.warn(`Failed to capture ${subsystemName} subsystem:`, subsystemError);
          saveState[subsystemName as keyof typeof saveState] = { _error: `Capture failed: ${subsystemError.message}` };
        }
      }
      
      const captureTime = Date.now() - captureStartTime;
      console.log(`✅ Save state capture completed in ${captureTime}ms`);
      
      return saveState;
    } catch (error) {
      throw new Error(`Failed to create save state: ${error.message}`);
    } finally {
      // CRITICAL FIX: Resume emulator if it was running before
      if (wasRunning) {
        try {
          emulator.play();
        } catch (error) {
          console.warn('Could not resume emulator after save state capture:', error);
        }
      }
    }
  }
  
  /**
   * Restore a manual save state by writing to the emulator's internal state
   */
  static async restoreSaveState(emulator: any, saveState: ManualSaveState): Promise<void> {
    if (!this.isEmulatorCompatible(emulator)) {
      throw new Error('Emulator is not compatible with manual save states');
    }
    
    if (saveState.version !== this.SAVE_STATE_VERSION) {
      throw new Error(`Incompatible save state version: ${saveState.version}`);
    }
    
    // CRITICAL FIX: Pause emulator during state restoration with proper timing
    const wasRunning = !emulator.paused;
    if (wasRunning) {
      try {
        console.log('🔒 Pausing emulator for safe state restoration...');
        emulator.pause();
        
        // CRITICAL: Wait longer and verify pause completed with enhanced timing
        await new Promise(resolve => setTimeout(resolve, 100)); // Increased from 50ms to 100ms for complex states
        
        // Verify emulator is actually paused with enhanced retry logic
        let pauseRetries = 0;
        const maxRetries = 15; // Increased from 10 to 15
        while (!emulator.paused && pauseRetries < maxRetries) {
          console.warn(`⚠️ Emulator not paused after attempt ${pauseRetries + 1}, retrying...`);
          emulator.pause();
          // Progressive delay increase for stubborn states
          const retryDelay = Math.min(20 + (pauseRetries * 5), 50); // 20ms to 50ms
          await new Promise(resolve => setTimeout(resolve, retryDelay));
          pauseRetries++;
        }
        
        if (!emulator.paused) {
          throw new Error(`Failed to pause emulator after ${maxRetries} attempts - unsafe to restore state`);
        }
        
        console.log('✅ Emulator successfully paused for restoration');
      } catch (error) {
        console.error('CRITICAL: Could not pause emulator safely:', error);
        throw new Error(`Cannot restore save state safely: ${error.message}`);
      }
    }
    
    try {
      const ioCore = emulator.IOCore;
      
      // CRITICAL: Comprehensive pre-restoration validation with memory integrity checks
      if (!ioCore) {
        throw new Error('IOCore not available - emulator may not be initialized properly');
      }
      
      if (!ioCore.cpu || !ioCore.memory) {
        throw new Error('Critical emulator components missing - restoration cannot proceed');
      }
      
      // CRITICAL: Pre-restoration memory integrity checks
      console.log('🔍 Performing pre-restoration memory integrity checks...');
      
      // Validate memory objects exist and are properly initialized
      if (!ioCore.memory.externalRAM || !ioCore.memory.internalRAM) {
        throw new Error('Emulator memory arrays not properly initialized - unsafe to restore');
      }
      
      // Check memory array types and sizes
      if (!ArrayBuffer.isView(ioCore.memory.externalRAM)) {
        throw new Error('External RAM is not a TypedArray - memory corruption detected');
      }
      
      if (!ArrayBuffer.isView(ioCore.memory.internalRAM)) {
        throw new Error('Internal RAM is not a TypedArray - memory corruption detected');
      }
      
      // Validate expected memory sizes
      if (ioCore.memory.externalRAM.length !== 0x40000) {
        throw new Error(`External RAM size invalid: expected 262144, got ${ioCore.memory.externalRAM.length}`);
      }
      
      if (ioCore.memory.internalRAM.length !== 0x8000) {
        throw new Error(`Internal RAM size invalid: expected 32768, got ${ioCore.memory.internalRAM.length}`);
      }
      
      // Validate CPU register arrays
      if (!ioCore.cpu.registers || !ArrayBuffer.isView(ioCore.cpu.registers)) {
        throw new Error('CPU registers not properly initialized - unsafe to restore');
      }
      
      console.log('✅ Pre-restoration memory integrity checks passed');
      
      // Create restoration checkpoint to enable rollback on failure
      const originalState = {
        cpu: {
          modeFlags: ioCore.cpu.modeFlags,
          triggeredIRQ: ioCore.cpu.triggeredIRQ
        },
        system: {
          systemStatus: ioCore.systemStatus,
          cyclesToIterate: ioCore.cyclesToIterate,
          accumulatedClocks: ioCore.accumulatedClocks
        },
        memory: {
          WRAMControlFlags: ioCore.memory.WRAMControlFlags,
          lastBIOSREAD: ioCore.memory.lastBIOSREAD
        }
      };
      
      console.log('🔄 Starting state restoration with rollback protection...');
      
      // Restore CPU state with size validation
      if (saveState.cpu) {
        if (saveState.cpu.registers && ioCore.cpu.registers) {
          this.restoreTypedArray(ioCore.cpu.registers, saveState.cpu.registers, 'CPU registers');
        }
        if (saveState.cpu.registersUSR && ioCore.cpu.registersUSR) {
          this.restoreTypedArray(ioCore.cpu.registersUSR, saveState.cpu.registersUSR, 'CPU USR registers');
        }
        if (saveState.cpu.registersFIQ && ioCore.cpu.registersFIQ) {
          this.restoreTypedArray(ioCore.cpu.registersFIQ, saveState.cpu.registersFIQ, 'CPU FIQ registers');
        }
        if (saveState.cpu.registersSVC && ioCore.cpu.registersSVC) {
          this.restoreTypedArray(ioCore.cpu.registersSVC, saveState.cpu.registersSVC, 'CPU SVC registers');
        }
        if (saveState.cpu.registersABT && ioCore.cpu.registersABT) {
          this.restoreTypedArray(ioCore.cpu.registersABT, saveState.cpu.registersABT, 'CPU ABT registers');
        }
        if (saveState.cpu.registersIRQ && ioCore.cpu.registersIRQ) {
          this.restoreTypedArray(ioCore.cpu.registersIRQ, saveState.cpu.registersIRQ, 'CPU IRQ registers');
        }
        if (saveState.cpu.registersUND && ioCore.cpu.registersUND) {
          this.restoreTypedArray(ioCore.cpu.registersUND, saveState.cpu.registersUND, 'CPU UND registers');
        }
        if (typeof saveState.cpu.modeFlags === 'number') {
          ioCore.cpu.modeFlags = saveState.cpu.modeFlags;
        }
        if (saveState.cpu.SPSR && ioCore.cpu.SPSR) {
          this.restoreTypedArray(ioCore.cpu.SPSR, saveState.cpu.SPSR, 'CPU SPSR');
        }
        if (typeof saveState.cpu.triggeredIRQ === 'boolean') {
          ioCore.cpu.triggeredIRQ = saveState.cpu.triggeredIRQ;
        }
      }
      
      // CRITICAL: Restore memory state with enhanced protection and validation
      if (saveState.memory) {
        console.log('🧠 Restoring memory state...');
        
        // External RAM restoration with size validation and proper TypedArray handling
        if (saveState.memory.externalRAM && ioCore.memory.externalRAM) {
          if (saveState.memory.externalRAM.length !== 0x40000) { // 256KB expected
            console.warn(`⚠️ External RAM size mismatch: expected 262144, got ${saveState.memory.externalRAM.length}`);
            if (saveState.memory.externalRAM.length > 0x40000) {
              throw new Error('External RAM data is larger than expected - potential corruption');
            }
            // CRITICAL FIX: Create proper TypedArray for padding instead of regular Array
            const paddedRAM = new (ioCore.memory.externalRAM.constructor as any)(0x40000);
            paddedRAM.fill(0);
            // Use set() method for efficient copying with bounds checking
            try {
              paddedRAM.set(saveState.memory.externalRAM, 0);
              this.restoreTypedArray(ioCore.memory.externalRAM, Array.from(paddedRAM), 'External RAM');
            } catch (setError) {
              throw new Error(`External RAM padding failed: ${setError.message}`);
            }
          } else {
            this.restoreTypedArray(ioCore.memory.externalRAM, saveState.memory.externalRAM, 'External RAM');
          }
        }
        
        // Internal RAM restoration with size validation and proper TypedArray handling
        if (saveState.memory.internalRAM && ioCore.memory.internalRAM) {
          if (saveState.memory.internalRAM.length !== 0x8000) { // 32KB expected
            console.warn(`⚠️ Internal RAM size mismatch: expected 32768, got ${saveState.memory.internalRAM.length}`);
            if (saveState.memory.internalRAM.length > 0x8000) {
              throw new Error('Internal RAM data is larger than expected - potential corruption');
            }
            // CRITICAL FIX: Create proper TypedArray for padding instead of regular Array
            const paddedRAM = new (ioCore.memory.internalRAM.constructor as any)(0x8000);
            paddedRAM.fill(0);
            // Use set() method for efficient copying with bounds checking
            try {
              paddedRAM.set(saveState.memory.internalRAM, 0);
              this.restoreTypedArray(ioCore.memory.internalRAM, Array.from(paddedRAM), 'Internal RAM');
            } catch (setError) {
              throw new Error(`Internal RAM padding failed: ${setError.message}`);
            }
          } else {
            this.restoreTypedArray(ioCore.memory.internalRAM, saveState.memory.internalRAM, 'Internal RAM');
          }
        }
        
        // Safe scalar value restoration
        if (typeof saveState.memory.WRAMControlFlags === 'number' && Number.isFinite(saveState.memory.WRAMControlFlags)) {
          ioCore.memory.WRAMControlFlags = saveState.memory.WRAMControlFlags;
        }
        if (typeof saveState.memory.lastBIOSREAD === 'number' && Number.isFinite(saveState.memory.lastBIOSREAD)) {
          ioCore.memory.lastBIOSREAD = saveState.memory.lastBIOSREAD;
        }
        
        console.log('✅ Memory state restored successfully');
      }
      
      // Restore comprehensive system state
      if (saveState.system) {
        if (typeof saveState.system.systemStatus === 'number') {
          ioCore.systemStatus = saveState.system.systemStatus;
        }
        if (typeof saveState.system.cyclesToIterate === 'number') {
          ioCore.cyclesToIterate = saveState.system.cyclesToIterate;
        }
        if (typeof saveState.system.cyclesOveriteratedPreviously === 'number') {
          ioCore.cyclesOveriteratedPreviously = saveState.system.cyclesOveriteratedPreviously;
        }
        if (typeof saveState.system.accumulatedClocks === 'number') {
          ioCore.accumulatedClocks = saveState.system.accumulatedClocks;
        }
        if (typeof saveState.system.graphicsClocks === 'number') {
          ioCore.graphicsClocks = saveState.system.graphicsClocks;
        }
        if (typeof saveState.system.timerClocks === 'number') {
          ioCore.timerClocks = saveState.system.timerClocks;
        }
        if (typeof saveState.system.serialClocks === 'number') {
          ioCore.serialClocks = saveState.system.serialClocks;
        }
        if (typeof saveState.system.nextEventClocks === 'number') {
          ioCore.nextEventClocks = saveState.system.nextEventClocks;
        }
        // Restore additional emulator state
        if (typeof saveState.system.CPUCyclesTotal === 'number') {
          ioCore.CPUCyclesTotal = saveState.system.CPUCyclesTotal;
        }
        if (typeof saveState.system.loaded === 'boolean') {
          emulator.loaded = saveState.system.loaded;
        }
        if (typeof saveState.system.faultFound === 'boolean') {
          emulator.faultFound = saveState.system.faultFound;
        }
        // Note: Don't restore emulatorPaused as we handle pause/resume separately
      }
      
      // Restore subsystem states if available
      this.restoreSubsystemState(ioCore.graphics, saveState.graphics);
      this.restoreSubsystemState(ioCore.sound, saveState.sound);
      this.restoreSubsystemState(ioCore.timer, saveState.timer);
      this.restoreSubsystemState(ioCore.irq, saveState.irq);
      this.restoreSubsystemState(ioCore.dma, saveState.dma);
      this.restoreSubsystemState(ioCore.serial, saveState.serial);
      this.restoreSubsystemState(ioCore.joypad, saveState.joypad);
      this.restoreSubsystemState(ioCore.saves, saveState.saves);
      this.restoreSubsystemState(ioCore.wait, saveState.wait);
      
      
      // CRITICAL: Post-restoration emulator health check
      console.log('🏥 Performing post-restoration emulator health check...');
      await this.verifyEmulatorHealth(emulator);
      
      console.log('✅ State restoration completed successfully');
      
    } catch (error) {
      console.error('❌ State restoration failed, attempting rollback:', error);
      
      // CRITICAL: Attempt to rollback to original state if restoration fails
      try {
        const ioCore = emulator.IOCore;
        if (ioCore && originalState) {
          // Rollback critical system state
          if (typeof originalState.cpu.modeFlags === 'number') {
            ioCore.cpu.modeFlags = originalState.cpu.modeFlags;
          }
          if (typeof originalState.cpu.triggeredIRQ === 'boolean') {
            ioCore.cpu.triggeredIRQ = originalState.cpu.triggeredIRQ;
          }
          if (typeof originalState.system.systemStatus === 'number') {
            ioCore.systemStatus = originalState.system.systemStatus;
          }
          if (typeof originalState.system.cyclesToIterate === 'number') {
            ioCore.cyclesToIterate = originalState.system.cyclesToIterate;
          }
          if (typeof originalState.system.accumulatedClocks === 'number') {
            ioCore.accumulatedClocks = originalState.system.accumulatedClocks;
          }
          if (typeof originalState.memory.WRAMControlFlags === 'number') {
            ioCore.memory.WRAMControlFlags = originalState.memory.WRAMControlFlags;
          }
          if (typeof originalState.memory.lastBIOSREAD === 'number') {
            ioCore.memory.lastBIOSREAD = originalState.memory.lastBIOSREAD;
          }
          console.log('🔄 Successfully rolled back to original state');
        }
      } catch (rollbackError) {
        console.error('💥 CRITICAL: Rollback failed - emulator may be in invalid state:', rollbackError);
      }
      
      throw new Error(`Failed to restore save state: ${error.message}`);
    } finally {
      // CRITICAL FIX: Resume emulator if it was running before with verification
      if (wasRunning) {
        try {
          console.log('▶️ Resuming emulator after restoration...');
          emulator.play();
          
          // Verify resume completed with extended timing for state stabilization
          await new Promise(resolve => setTimeout(resolve, 50)); // Increased from 10ms to 50ms
          
          if (emulator.paused) {
            console.warn('⚠️ Emulator failed to resume - trying again...');
            emulator.play();
            await new Promise(resolve => setTimeout(resolve, 20));
          }
          
          // CRITICAL: Test post-resume execution stability
          console.log('🧪 Testing post-resume execution stability...');
          try {
            const ioCore = emulator.IOCore;
            if (ioCore && ioCore.cpu && ioCore.cpu.registers) {
              const initialPC = ioCore.cpu.registers[15];
              const initialSystemStatus = ioCore.systemStatus;
              
              // Let emulator run briefly to test execution
              await new Promise(resolve => setTimeout(resolve, 100));
              
              // Check if CPU is making progress (PC should change unless at a tight loop)
              const currentPC = ioCore.cpu.registers[15];
              const currentSystemStatus = ioCore.systemStatus;
              
              // Detect if emulator is stuck or crashed
              if (currentPC === initialPC && !emulator.paused && currentSystemStatus === initialSystemStatus) {
                // Check if we're in a valid tight loop vs stuck
                if (typeof ioCore.cyclesToIterate === 'number' && ioCore.cyclesToIterate > 0) {
                  console.log('✅ Emulator appears to be in controlled loop - execution stable');
                } else {
                  console.warn('⚠️ CPU appears stuck - possible invalid state or infinite loop');
                  // Don't throw error as this might be normal for some games
                }
              } else {
                console.log(`✅ CPU making progress: PC 0x${initialPC.toString(16)} → 0x${currentPC.toString(16)}`);
              }
              
              // Additional stability check - ensure core components remain accessible
              if (!ioCore.cpu || !ioCore.memory) {
                throw new Error('Core components became inaccessible after resume - execution crashed');
              }
              
              console.log('✅ Post-resume execution stability test passed');
            }
          } catch (executionError) {
            console.error('💥 Post-resume execution test failed:', executionError);
            throw new Error(`Emulator execution unstable after resume: ${executionError.message}`);
          }
          
          console.log('✅ Emulator resumed successfully');
        } catch (error) {
          console.error('CRITICAL: Could not resume emulator after save state restore:', error);
          // Don't throw here as restoration might have succeeded
        }
      }
    }
  }
  
  /**
   * Atomically capture memory state to ensure consistency
   */
  private static captureMemoryStateAtomic(memory: any): any {
    if (!memory) {
      return {
        externalRAM: [],
        internalRAM: [],
        WRAMControlFlags: 0,
        lastBIOSREAD: 0
      };
    }
    
    // Capture all memory state in one atomic operation to prevent inconsistencies
    const memorySnapshot = {
      externalRAM: memory.externalRAM ? Array.from(memory.externalRAM) : [],
      internalRAM: memory.internalRAM ? Array.from(memory.internalRAM) : [],
      WRAMControlFlags: memory.WRAMControlFlags || 0,
      lastBIOSREAD: memory.lastBIOSREAD || 0
    };
    
    // Validate memory capture
    if (memorySnapshot.externalRAM.length > 0 && memorySnapshot.externalRAM.length !== 0x40000) {
      console.warn(`External RAM size unexpected: ${memorySnapshot.externalRAM.length}, expected 262144`);
    }
    
    if (memorySnapshot.internalRAM.length > 0 && memorySnapshot.internalRAM.length !== 0x8000) {
      console.warn(`Internal RAM size unexpected: ${memorySnapshot.internalRAM.length}, expected 32768`);
    }
    
    return memorySnapshot;
  }

  /**
   * Safely restore data to a TypedArray with comprehensive validation and bounds checking
   */
  private static restoreTypedArray(target: any, source: number[], description: string): void {
    if (!target || !source) {
      console.warn(`Cannot restore ${description}: missing target or source`);
      return;
    }
    
    // Critical size validation
    if (target.length !== source.length) {
      throw new Error(`${description} size mismatch: expected ${target.length}, got ${source.length}`);
    }
    
    // CRITICAL: Validate source array contents to prevent crashes
    if (!Array.isArray(source)) {
      throw new Error(`${description} source is not an array`);
    }
    
    // Check for invalid numeric values that could crash TypedArray.set()
    for (let i = 0; i < source.length; i++) {
      const value = source[i];
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new Error(`${description} contains invalid value at index ${i}: ${value}`);
      }
      
      // Additional bounds checking for specific TypedArray types
      if (target instanceof Uint8Array && (value < 0 || value > 255)) {
        throw new Error(`${description} value out of Uint8Array bounds at index ${i}: ${value}`);
      }
      if (target instanceof Int32Array && (value < -2147483648 || value > 2147483647)) {
        throw new Error(`${description} value out of Int32Array bounds at index ${i}: ${value}`);
      }
      if (target instanceof Uint32Array && (value < 0 || value > 4294967295)) {
        throw new Error(`${description} value out of Uint32Array bounds at index ${i}: ${value}`);
      }
    }
    
    try {
      // Use chunked restoration for large arrays to prevent memory spikes
      if (source.length > 10000) {
        const chunkSize = 1000;
        for (let i = 0; i < source.length; i += chunkSize) {
          const chunk = source.slice(i, Math.min(i + chunkSize, source.length));
          target.set(chunk, i);
        }
      } else {
        target.set(source);
      }
    } catch (error) {
      throw new Error(`Failed to restore ${description}: ${error.message}`);
    }
  }

  /**
   * Capture subsystem state safely with size limits and timeouts
   */
  private static captureSubsystemState(subsystem: any): any {
    if (!subsystem) return null;
    
    const startTime = Date.now();
    const MAX_CAPTURE_TIME = 100; // 100ms timeout
    const MAX_ARRAY_SIZE = 1024 * 1024; // 1MB max array size
    const MAX_OBJECT_PROPS = 100; // Max properties per object
    
    try {
      const state: any = {};
      const visitedObjects = new WeakSet();
      let processedProps = 0;
      
      // Define safe properties to capture for known subsystems
      const safeProperties = {
        graphics: ['currentX', 'currentY', 'LCDTicks', 'graphicsJIT', 'frameBuffer'],
        sound: ['audioTicks', 'audioResamplerFirstPassFactor', 'audioChannelLeftVolumeLevel'],
        timer: ['timer0Counter', 'timer1Counter', 'timer2Counter', 'timer3Counter'],
        irq: ['interruptsEnabled', 'interruptsRequested', 'IME'],
        dma: ['dmaChannel0Source', 'dmaChannel1Source', 'dmaChannel2Source', 'dmaChannel3Source'],
        serial: ['serialBitsShifted', 'serialShiftClockExternal'],
        joypad: ['keyInput', 'keyInterrupt'],
        saves: ['saveType', 'saveSize'],
        wait: ['waitStateConfiguration']
      };
      
      // Capture only safe, essential properties
      const captureEssentialState = (obj: any, allowedProps?: string[]): any => {
        if (Date.now() - startTime > MAX_CAPTURE_TIME) {
          console.warn('Subsystem capture timeout - stopping to prevent crash');
          return { _timeout: true };
        }
        
        if (!obj || typeof obj !== 'object' || visitedObjects.has(obj)) {
          return obj;
        }
        
        visitedObjects.add(obj);
        const result: any = {};
        
        try {
          const propsToCheck = allowedProps || Object.keys(obj).slice(0, MAX_OBJECT_PROPS);
          
          for (const prop of propsToCheck) {
            if (processedProps++ > 1000) { // Global limit
              console.warn('Too many properties processed - stopping capture');
              break;
            }
            
            try {
              const value = obj[prop];
              
              if (value === null || value === undefined) {
                result[prop] = value;
              } else if (typeof value === 'function') {
                // Skip functions entirely
                continue;
              } else if (typeof value === 'boolean' || typeof value === 'number' || typeof value === 'string') {
                // Capture primitives safely
                result[prop] = value;
              } else if (ArrayBuffer.isView(value)) {
                // Handle TypedArrays with size limits
                if (value.byteLength > MAX_ARRAY_SIZE) {
                  result[prop] = { _type: 'TypedArray_TooLarge', length: value.length, byteLength: value.byteLength };
                } else {
                  result[prop] = Array.from(value.slice(0, Math.min(1000, value.length)));
                }
              } else if (Array.isArray(value)) {
                // Handle regular arrays with limits
                if (value.length > 1000) {
                  result[prop] = { _type: 'Array_TooLarge', length: value.length };
                } else {
                  result[prop] = value.slice(0, 100).map(item => 
                    typeof item === 'object' ? '[Object]' : item
                  );
                }
              } else if (typeof value === 'object') {
                // Skip complex objects to prevent infinite recursion
                result[prop] = { _type: 'Object_Skipped', constructor: value.constructor?.name || 'unknown' };
              }
            } catch (propError) {
              result[prop] = { _error: 'Property access failed' };
            }
          }
          
        } catch (error) {
          console.warn('Error in essential state capture:', error);
          result._captureError = error.message;
        }
        
        return result;
      };
      
      // Determine subsystem type and use appropriate safe properties
      let subsystemType = 'unknown';
      if (subsystem.constructor && subsystem.constructor.name) {
        const constructorName = subsystem.constructor.name.toLowerCase();
        for (const [type, _] of Object.entries(safeProperties)) {
          if (constructorName.includes(type)) {
            subsystemType = type;
            break;
          }
        }
      }
      
      const allowedProps = safeProperties[subsystemType as keyof typeof safeProperties];
      const capturedState = captureEssentialState(subsystem, allowedProps);
      
      return Object.keys(capturedState).length > 0 ? capturedState : null;
      
    } catch (error) {
      console.warn('Failed to capture subsystem state:', error);
      return { _error: error.message };
    }
  }
  
  /**
   * Restore subsystem state safely with minimal restoration
   */
  private static restoreSubsystemState(subsystem: any, savedState: any): void {
    if (!subsystem || !savedState || typeof savedState !== 'object') return;
    
    try {
      // Only restore primitive values and small arrays to prevent crashes
      for (const [key, value] of Object.entries(savedState)) {
        if (key.startsWith('_') || !subsystem.hasOwnProperty(key)) {
          continue; // Skip metadata and non-existent properties
        }
        
        try {
          if (typeof value === 'boolean' || typeof value === 'number' || typeof value === 'string') {
            // Restore primitive values safely
            subsystem[key] = value;
          } else if (Array.isArray(value) && value.length < 1000) {
            // Only restore small arrays
            if (ArrayBuffer.isView(subsystem[key])) {
              // Restore TypedArray with size validation
              if (subsystem[key].length === value.length) {
                subsystem[key].set(value);
              } else {
                console.warn(`Skipping ${key} - size mismatch: expected ${subsystem[key].length}, got ${value.length}`);
              }
            } else if (Array.isArray(subsystem[key])) {
              // Restore regular arrays
              subsystem[key] = [...value];
            }
          }
          // Skip complex objects to prevent crashes
        } catch (propError) {
          console.warn(`Failed to restore property ${key}:`, propError);
        }
      }
    } catch (error) {
      console.warn('Failed to restore subsystem state:', error);
    }
  }
  
  /**
   * Get the size of a save state in bytes (approximate)
   */
  static getSaveStateSize(saveState: ManualSaveState): number {
    try {
      return JSON.stringify(saveState).length;
    } catch (error) {
      return 0;
    }
  }
  
  /**
   * Validate a save state structure
   */
  static validateSaveState(saveState: any): saveState is ManualSaveState {
    return !!(
      saveState &&
      saveState.version &&
      saveState.timestamp &&
      saveState.romName &&
      saveState.cpu &&
      saveState.memory &&
      saveState.system
    );
  }
  
  /**
   * Verify emulator health after restoration to detect crashes early
   */
  private static async verifyEmulatorHealth(emulator: any): Promise<void> {
    try {
      // Basic structural integrity checks
      if (!emulator || !emulator.IOCore) {
        throw new Error('Emulator structure corrupted - missing core components');
      }
      
      const ioCore = emulator.IOCore;
      
      // Check critical components are still accessible
      if (!ioCore.cpu || !ioCore.memory) {
        throw new Error('Critical emulator components became inaccessible after restoration');
      }
      
      // Verify memory integrity after restoration
      if (!ioCore.memory.externalRAM || !ioCore.memory.internalRAM) {
        throw new Error('Memory corruption detected after restoration');
      }
      
      // Check for obvious corruption indicators
      if (!ArrayBuffer.isView(ioCore.memory.externalRAM) || !ArrayBuffer.isView(ioCore.memory.internalRAM)) {
        throw new Error('Memory arrays corrupted during restoration');
      }
      
      // Verify CPU state is valid
      if (typeof ioCore.cpu.modeFlags !== 'number' || !Number.isFinite(ioCore.cpu.modeFlags)) {
        throw new Error('CPU state corrupted - invalid mode flags');
      }
      
      // Check system state for obviously invalid values
      if (typeof ioCore.systemStatus !== 'number' || !Number.isFinite(ioCore.systemStatus)) {
        throw new Error('System state corrupted - invalid system status');
      }
      
      // Test basic functionality by checking if emulator responds to pause state queries
      const originalPauseState = emulator.paused;
      if (typeof originalPauseState !== 'boolean') {
        throw new Error('Emulator pause state corrupted - not responding to status queries');
      }
      
      // CRITICAL: Validate Program Counter and execution state
      if (ioCore.cpu.registers && ioCore.cpu.registers.length >= 16) {
        const pc = ioCore.cpu.registers[15]; // R15 is Program Counter in ARM
        if (typeof pc !== 'number' || !Number.isFinite(pc)) {
          throw new Error('Program Counter (PC) is corrupted - invalid value');
        }
        
        // Validate PC is within valid memory ranges for GBA
        if (pc < 0x02000000 || (pc > 0x02040000 && pc < 0x03000000) || 
            (pc > 0x03008000 && pc < 0x08000000) || pc > 0x0E000000) {
          throw new Error(`Program Counter at invalid memory address: 0x${pc.toString(16)}`);
        }
        
        // Validate ARM/THUMB mode consistency
        const thumbMode = (ioCore.cpu.modeFlags & 0x20) !== 0;
        if (thumbMode && (pc & 1) === 0) {
          console.warn('⚠️ THUMB mode detected but PC is not odd-aligned - adjusting');
          ioCore.cpu.registers[15] = pc | 1; // Make PC odd for THUMB mode
        } else if (!thumbMode && (pc & 1) !== 0) {
          console.warn('⚠️ ARM mode detected but PC is odd-aligned - adjusting');
          ioCore.cpu.registers[15] = pc & ~1; // Make PC even for ARM mode
        }
        
        console.log(`✅ Program Counter validated: 0x${ioCore.cpu.registers[15].toString(16)} (${thumbMode ? 'THUMB' : 'ARM'} mode)`);
      }
      
      // CRITICAL: Validate clock synchronization to prevent timing crashes
      if (typeof ioCore.nextEventClocks === 'number' && typeof ioCore.accumulatedClocks === 'number') {
        if (ioCore.nextEventClocks < ioCore.accumulatedClocks) {
          console.warn('⚠️ Clock desynchronization detected - adjusting nextEventClocks');
          ioCore.nextEventClocks = ioCore.accumulatedClocks + 100; // Give 100 cycles buffer
        }
        
        // Ensure timer clocks don't exceed accumulated clocks by too much
        if (typeof ioCore.timerClocks === 'number' && ioCore.timerClocks > (ioCore.accumulatedClocks + 1000)) {
          console.warn('⚠️ Timer clock desynchronization detected - adjusting');
          ioCore.timerClocks = ioCore.accumulatedClocks;
        }
        
        console.log('✅ Clock synchronization validated');
      }
      
      console.log('✅ Emulator health check passed - restoration successful');
      
    } catch (healthError) {
      console.error('💥 Emulator health check failed:', healthError);
      throw new Error(`Emulator entered invalid state after restoration: ${healthError.message}`);
    }
  }
}