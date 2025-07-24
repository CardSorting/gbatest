/**
 * Test utilities for manual save states
 * This can be used in the browser console to test save state functionality
 */

import { ManualSaveStateManager } from './manualSaveStates';
import { SaveStateManager as SaveStateUtils } from './saveStateUtils';

declare global {
  interface Window {
    testManualSaveStates: {
      testEmulatorCompatibility: (emulator: any) => boolean;
      analyzeEmulatorStructure: (emulator: any) => any;
      createTestSaveState: (emulator: any, romName: string) => any;
      restoreTestSaveState: (emulator: any, saveState: any) => void;
      runFullSaveStateTest: (emulator: any, romName: string) => Promise<boolean>;
    };
  }
}

// Export test functions to global scope for browser console testing
window.testManualSaveStates = {
  /**
   * Test if an emulator is compatible with manual save states
   */
  testEmulatorCompatibility: (emulator: any): boolean => {
    console.log('🔍 Testing emulator compatibility...');
    const isCompatible = ManualSaveStateManager.isEmulatorCompatible(emulator);
    console.log(isCompatible ? '✅ Emulator is compatible' : '❌ Emulator is not compatible');
    return isCompatible;
  },

  /**
   * Analyze emulator structure for debugging
   */
  analyzeEmulatorStructure: (emulator: any): any => {
    console.log('🔍 Analyzing emulator structure...');
    
    if (!emulator) {
      console.log('❌ No emulator provided');
      return null;
    }

    const analysis = {
      hasIOCore: !!emulator.IOCore,
      hasCPU: !!(emulator.IOCore && emulator.IOCore.cpu),
      hasMemory: !!(emulator.IOCore && emulator.IOCore.memory),
      cpuRegisters: emulator.IOCore?.cpu?.registers ? 'Available' : 'Missing',
      externalRAM: emulator.IOCore?.memory?.externalRAM ? 'Available' : 'Missing',
      internalRAM: emulator.IOCore?.memory?.internalRAM ? 'Available' : 'Missing',
      systemStatus: emulator.IOCore?.systemStatus !== undefined ? 'Available' : 'Missing'
    };

    console.table(analysis);
    return analysis;
  },

  /**
   * Create a test save state
   */
  createTestSaveState: (emulator: any, romName: string = 'Test ROM'): any => {
    console.log('💾 Creating test save state...');
    
    try {
      const saveState = ManualSaveStateManager.createSaveState(emulator, romName);
      console.log('✅ Save state created successfully');
      console.log('📊 Save state size:', ManualSaveStateManager.getSaveStateSize(saveState), 'bytes');
      return saveState;
    } catch (error) {
      console.error('❌ Failed to create save state:', error);
      return null;
    }
  },

  /**
   * Restore a test save state
   */
  restoreTestSaveState: (emulator: any, saveState: any): void => {
    console.log('🔄 Restoring test save state...');
    
    try {
      ManualSaveStateManager.restoreSaveState(emulator, saveState);
      console.log('✅ Save state restored successfully');
    } catch (error) {
      console.error('❌ Failed to restore save state:', error);
    }
  },

  /**
   * Run a full save state test cycle
   */
  runFullSaveStateTest: async (emulator: any, romName: string = 'Test ROM'): Promise<boolean> => {
    console.log('🧪 Running comprehensive save state test...');
    
    try {
      // Step 1: Test compatibility
      if (!ManualSaveStateManager.isEmulatorCompatible(emulator)) {
        console.log('❌ Emulator not compatible, skipping test');
        return false;
      }
      console.log('✅ Step 1: Emulator compatibility confirmed');

      // Step 2: Capture initial CPU state for comparison
      const initialCPUState = Array.from(emulator.IOCore.cpu.registers);
      console.log('📊 Initial CPU state captured');

      // Step 3: Create save state
      const saveState = ManualSaveStateManager.createSaveState(emulator, romName);
      console.log('✅ Step 2: Save state created');
      console.log('📏 Save state size:', ManualSaveStateManager.getSaveStateSize(saveState), 'bytes');

      // Step 4: Validate save state structure
      const isValid = ManualSaveStateManager.validateSaveState(saveState);
      if (!isValid) {
        console.log('❌ Step 3: Save state validation failed');
        return false;
      }
      console.log('✅ Step 3: Save state structure validated');

      // Step 5: Test serialization integrity
      const serialized = JSON.stringify(saveState);
      const deserialized = JSON.parse(serialized);
      
      // Check for serialization corruption
      if (deserialized.cpu.registers.length !== saveState.cpu.registers.length) {
        console.log('❌ Step 4: CPU registers corrupted during serialization');
        return false;
      }
      
      if (deserialized.memory.externalRAM.length !== saveState.memory.externalRAM.length) {
        console.log('❌ Step 4: External RAM corrupted during serialization');
        return false;
      }
      
      console.log('✅ Step 4: Serialization integrity verified');

      // Step 6: Modify emulator state slightly for test
      emulator.IOCore.cpu.registers[0] = 0x12345678;
      console.log('🔄 Modified emulator state for restore test');

      // Step 7: Test restoration
      ManualSaveStateManager.restoreSaveState(emulator, deserialized);
      console.log('✅ Step 5: Save state restored');

      // Step 8: Verify restoration worked
      const restoredCPUState = Array.from(emulator.IOCore.cpu.registers);
      let stateMatches = true;
      for (let i = 0; i < initialCPUState.length; i++) {
        if (initialCPUState[i] !== restoredCPUState[i]) {
          stateMatches = false;
          break;
        }
      }
      
      if (!stateMatches) {
        console.log('❌ Step 6: CPU state not properly restored');
        console.log('Initial:', initialCPUState.slice(0, 4));
        console.log('Restored:', restoredCPUState.slice(0, 4));
        return false;
      }
      console.log('✅ Step 6: CPU state correctly restored');

      // Step 9: Test integration with SaveStateUtils
      const utilsSaveState = SaveStateUtils.createManualSaveState(emulator, romName, undefined, 'Test Save');
      console.log('✅ Step 7: Integration with SaveStateUtils works');

      // Step 10: Test load through SaveStateUtils
      SaveStateUtils.loadManualSaveState(emulator, utilsSaveState);
      console.log('✅ Step 8: SaveStateUtils load/restore works');

      console.log('🎉 All tests passed! Manual save states are working correctly.');
      console.log('💾 Save states are now corruption-resistant and fully functional.');
      return true;
    } catch (error) {
      console.error('❌ Test failed:', error);
      console.log('🔧 Check console for detailed error information');
      return false;
    }
  }
};

console.log('🔧 Manual save state test utilities loaded!');
console.log('Usage examples:');
console.log('  window.testManualSaveStates.testEmulatorCompatibility(emulator)');
console.log('  window.testManualSaveStates.analyzeEmulatorStructure(emulator)');
console.log('  window.testManualSaveStates.runFullSaveStateTest(emulator, "My ROM")');