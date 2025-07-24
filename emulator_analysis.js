/**
 * Emulator Internal Structure Analysis
 * This script explores the iodine-gba emulator's internal structure
 * to identify accessible state for save state implementation
 */

// Helper function to deeply inspect an object's properties
function inspectObject(obj, name = 'object', maxDepth = 3, currentDepth = 0, visited = new Set()) {
  if (currentDepth >= maxDepth || !obj || typeof obj !== 'object' || visited.has(obj)) {
    return {};
  }
  
  visited.add(obj);
  const result = {};
  
  try {
    // Get all property names (including non-enumerable)
    const allProps = new Set([
      ...Object.getOwnPropertyNames(obj),
      ...Object.keys(obj)
    ]);
    
    for (const prop of allProps) {
      try {
        const value = obj[prop];
        const type = typeof value;
        
        result[prop] = {
          type: type,
          constructor: value?.constructor?.name || 'unknown',
          isArray: Array.isArray(value),
          length: value?.length,
          enumerable: obj.propertyIsEnumerable(prop)
        };
        
        // For typed arrays, show some additional info
        if (value && (
          value.constructor.name.includes('Array') || 
          value.constructor.name.includes('Buffer')
        )) {
          result[prop].isTypedArray = true;
          result[prop].byteLength = value.byteLength;
          result[prop].buffer = value.buffer ? 'has buffer' : 'no buffer';
        }
        
        // Recursively inspect objects
        if (type === 'object' && value !== null && currentDepth < maxDepth - 1) {
          result[prop].properties = inspectObject(value, `${name}.${prop}`, maxDepth, currentDepth + 1, visited);
        }
        
        // For functions, try to get their string representation
        if (type === 'function') {
          const funcStr = value.toString();
          result[prop].signature = funcStr.substring(0, Math.min(200, funcStr.indexOf('{') || 200));
        }
        
      } catch (error) {
        result[prop] = { error: error.message, type: 'inaccessible' };
      }
    }
  } catch (error) {
    result._error = error.message;
  }
  
  return result;
}

// Function to extract potential save state data
function extractEmulatorState(emulator) {
  console.log('🔍 Analyzing emulator structure...');
  
  const analysis = {
    mainProperties: inspectObject(emulator, 'emulator', 2),
    ioCore: null,
    cpu: null,
    memory: null,
    potentialStateData: {}
  };
  
  // Deep dive into IOCore if available
  if (emulator.IOCore) {
    console.log('📱 Found IOCore - analyzing...');
    analysis.ioCore = inspectObject(emulator.IOCore, 'IOCore', 3);
    
    // Extract CPU state
    if (emulator.IOCore.cpu) {
      console.log('🧠 Found CPU - analyzing registers and state...');
      analysis.cpu = {
        registers: emulator.IOCore.cpu.registers ? Array.from(emulator.IOCore.cpu.registers) : null,
        registersUSR: emulator.IOCore.cpu.registersUSR ? Array.from(emulator.IOCore.cpu.registersUSR) : null,
        registersFIQ: emulator.IOCore.cpu.registersFIQ ? Array.from(emulator.IOCore.cpu.registersFIQ) : null,
        registersSVC: emulator.IOCore.cpu.registersSVC ? Array.from(emulator.IOCore.cpu.registersSVC) : null,
        registersABT: emulator.IOCore.cpu.registersABT ? Array.from(emulator.IOCore.cpu.registersABT) : null,
        registersIRQ: emulator.IOCore.cpu.registersIRQ ? Array.from(emulator.IOCore.cpu.registersIRQ) : null,
        registersUND: emulator.IOCore.cpu.registersUND ? Array.from(emulator.IOCore.cpu.registersUND) : null,
        modeFlags: emulator.IOCore.cpu.modeFlags,
        branchFlags: emulator.IOCore.cpu.branchFlags,
        SPSR: emulator.IOCore.cpu.SPSR ? Array.from(emulator.IOCore.cpu.SPSR) : null,
        triggeredIRQ: emulator.IOCore.cpu.triggeredIRQ
      };
    }
    
    // Extract Memory state
    if (emulator.IOCore.memory) {
      console.log('💾 Found Memory - analyzing RAM and state...');
      analysis.memory = {
        externalRAM: emulator.IOCore.memory.externalRAM ? 'Uint8Array(' + emulator.IOCore.memory.externalRAM.length + ')' : null,
        internalRAM: emulator.IOCore.memory.internalRAM ? 'Uint8Array(' + emulator.IOCore.memory.internalRAM.length + ')' : null,
        WRAMControlFlags: emulator.IOCore.memory.WRAMControlFlags,
        lastBIOSREAD: emulator.IOCore.memory.lastBIOSREAD
      };
    }
    
    // Check for other important subsystems
    const subsystems = ['gfx', 'sound', 'timer', 'irq', 'dma', 'serial', 'joypad', 'saves', 'wait'];
    analysis.potentialStateData.subsystems = {};
    
    subsystems.forEach(system => {
      if (emulator.IOCore[system]) {
        console.log(`🔧 Found ${system} subsystem - analyzing...`);
        analysis.potentialStateData.subsystems[system] = inspectObject(emulator.IOCore[system], system, 2);
      }
    });
    
    // Check IOCore state machine properties
    if (emulator.IOCore.systemStatus !== undefined) {
      analysis.potentialStateData.systemStatus = emulator.IOCore.systemStatus;
    }
    if (emulator.IOCore.cyclesToIterate !== undefined) {
      analysis.potentialStateData.cyclesToIterate = emulator.IOCore.cyclesToIterate;
    }
    if (emulator.IOCore.accumulatedClocks !== undefined) {
      analysis.potentialStateData.accumulatedClocks = emulator.IOCore.accumulatedClocks;
    }
  }
  
  // Check for any freeze/defrost methods
  analysis.saveStateMethods = {
    hasFreeze: typeof emulator.freeze === 'function',
    hasDefrost: typeof emulator.defrost === 'function',
    hasExportSave: typeof emulator.exportSave === 'function',
    hasImportSave: typeof emulator.importSave === 'function'
  };
  
  return analysis;
}

// Function to attempt manual save state creation
function createManualSaveState(emulator) {
  console.log('💾 Attempting to create manual save state...');
  
  if (!emulator.IOCore) {
    console.error('❌ No IOCore found - cannot create save state');
    return null;
  }
  
  try {
    const saveState = {
      version: '1.0',
      timestamp: Date.now(),
      
      // CPU State
      cpu: emulator.IOCore.cpu ? {
        registers: emulator.IOCore.cpu.registers ? Array.from(emulator.IOCore.cpu.registers) : null,
        registersUSR: emulator.IOCore.cpu.registersUSR ? Array.from(emulator.IOCore.cpu.registersUSR) : null,
        registersFIQ: emulator.IOCore.cpu.registersFIQ ? Array.from(emulator.IOCore.cpu.registersFIQ) : null,
        registersSVC: emulator.IOCore.cpu.registersSVC ? Array.from(emulator.IOCore.cpu.registersSVC) : null,
        registersABT: emulator.IOCore.cpu.registersABT ? Array.from(emulator.IOCore.cpu.registersABT) : null,
        registersIRQ: emulator.IOCore.cpu.registersIRQ ? Array.from(emulator.IOCore.cpu.registersIRQ) : null,
        registersUND: emulator.IOCore.cpu.registersUND ? Array.from(emulator.IOCore.cpu.registersUND) : null,
        modeFlags: emulator.IOCore.cpu.modeFlags,
        branchFlags: emulator.IOCore.cpu.branchFlags,
        SPSR: emulator.IOCore.cpu.SPSR ? Array.from(emulator.IOCore.cpu.SPSR) : null,
        triggeredIRQ: emulator.IOCore.cpu.triggeredIRQ
      } : null,
      
      // Memory State
      memory: emulator.IOCore.memory ? {
        externalRAM: emulator.IOCore.memory.externalRAM ? Array.from(emulator.IOCore.memory.externalRAM) : null,
        internalRAM: emulator.IOCore.memory.internalRAM ? Array.from(emulator.IOCore.memory.internalRAM) : null,
        WRAMControlFlags: emulator.IOCore.memory.WRAMControlFlags,
        lastBIOSREAD: emulator.IOCore.memory.lastBIOSREAD
      } : null,
      
      // System State
      system: {
        systemStatus: emulator.IOCore.systemStatus,
        cyclesToIterate: emulator.IOCore.cyclesToIterate,
        cyclesOveriteratedPreviously: emulator.IOCore.cyclesOveriteratedPreviously,
        accumulatedClocks: emulator.IOCore.accumulatedClocks,
        graphicsClocks: emulator.IOCore.graphicsClocks,
        timerClocks: emulator.IOCore.timerClocks,
        serialClocks: emulator.IOCore.serialClocks,
        nextEventClocks: emulator.IOCore.nextEventClocks
      },
      
      // Graphics State (partial)  
      graphics: emulator.IOCore.gfx ? {
        // Add specific graphics state properties here if accessible
        _type: 'graphics_state_placeholder'
      } : null,
      
      // Other subsystem states could be added here
      timer: emulator.IOCore.timer ? { _type: 'timer_state_placeholder' } : null,
      sound: emulator.IOCore.sound ? { _type: 'sound_state_placeholder' } : null,
      irq: emulator.IOCore.irq ? { _type: 'irq_state_placeholder' } : null
    };
    
    console.log('✅ Manual save state created successfully');
    return saveState;
    
  } catch (error) {
    console.error('❌ Failed to create manual save state:', error);
    return null;
  }
}

// Function to attempt manual save state restoration
function restoreManualSaveState(emulator, saveState) {
  console.log('📥 Attempting to restore manual save state...');
  
  if (!emulator.IOCore || !saveState) {
    console.error('❌ No IOCore or invalid save state - cannot restore');
    return false;
  }
  
  try {
    // Restore CPU State
    if (saveState.cpu && emulator.IOCore.cpu) {
      if (saveState.cpu.registers && emulator.IOCore.cpu.registers) {
        for (let i = 0; i < saveState.cpu.registers.length; i++) {
          emulator.IOCore.cpu.registers[i] = saveState.cpu.registers[i];
        }
      }
      if (saveState.cpu.registersUSR && emulator.IOCore.cpu.registersUSR) {
        for (let i = 0; i < saveState.cpu.registersUSR.length; i++) {
          emulator.IOCore.cpu.registersUSR[i] = saveState.cpu.registersUSR[i];
        }
      }
      // Restore other register banks
      ['registersFIQ', 'registersSVC', 'registersABT', 'registersIRQ', 'registersUND'].forEach(regBank => {
        if (saveState.cpu[regBank] && emulator.IOCore.cpu[regBank]) {
          for (let i = 0; i < saveState.cpu[regBank].length; i++) {
            emulator.IOCore.cpu[regBank][i] = saveState.cpu[regBank][i];
          }
        }
      });
      
      if (saveState.cpu.SPSR && emulator.IOCore.cpu.SPSR) {
        for (let i = 0; i < saveState.cpu.SPSR.length; i++) {
          emulator.IOCore.cpu.SPSR[i] = saveState.cpu.SPSR[i];
        }
      }
      
      emulator.IOCore.cpu.modeFlags = saveState.cpu.modeFlags;
      emulator.IOCore.cpu.branchFlags = saveState.cpu.branchFlags;
      emulator.IOCore.cpu.triggeredIRQ = saveState.cpu.triggeredIRQ;
    }
    
    // Restore Memory State
    if (saveState.memory && emulator.IOCore.memory) {
      if (saveState.memory.externalRAM && emulator.IOCore.memory.externalRAM) {
        for (let i = 0; i < saveState.memory.externalRAM.length; i++) {
          emulator.IOCore.memory.externalRAM[i] = saveState.memory.externalRAM[i];
        }
      }
      if (saveState.memory.internalRAM && emulator.IOCore.memory.internalRAM) {
        for (let i = 0; i < saveState.memory.internalRAM.length; i++) {
          emulator.IOCore.memory.internalRAM[i] = saveState.memory.internalRAM[i];
        }
      }
      
      emulator.IOCore.memory.WRAMControlFlags = saveState.memory.WRAMControlFlags;
      emulator.IOCore.memory.lastBIOSREAD = saveState.memory.lastBIOSREAD;
    }
    
    // Restore System State
    if (saveState.system) {
      emulator.IOCore.systemStatus = saveState.system.systemStatus;
      emulator.IOCore.cyclesToIterate = saveState.system.cyclesToIterate;
      emulator.IOCore.cyclesOveriteratedPreviously = saveState.system.cyclesOveriteratedPreviously;
      emulator.IOCore.accumulatedClocks = saveState.system.accumulatedClocks;
      emulator.IOCore.graphicsClocks = saveState.system.graphicsClocks;
      emulator.IOCore.timerClocks = saveState.system.timerClocks;
      emulator.IOCore.serialClocks = saveState.system.serialClocks;
      emulator.IOCore.nextEventClocks = saveState.system.nextEventClocks;
    }
    
    console.log('✅ Manual save state restored successfully');
    return true;
    
  } catch (error) {
    console.error('❌ Failed to restore manual save state:', error);
    return false;
  }
}

// Export functions for use in browser console
if (typeof window !== 'undefined') {
  window.emulatorAnalysis = {
    inspectObject,
    extractEmulatorState,
    createManualSaveState,
    restoreManualSaveState
  };
  
  console.log('🛠️ Emulator analysis tools loaded. Available functions:');
  console.log('- window.emulatorAnalysis.extractEmulatorState(emulator)');
  console.log('- window.emulatorAnalysis.createManualSaveState(emulator)');
  console.log('- window.emulatorAnalysis.restoreManualSaveState(emulator, saveState)');
}

export {
  inspectObject,
  extractEmulatorState,
  createManualSaveState,
  restoreManualSaveState
};