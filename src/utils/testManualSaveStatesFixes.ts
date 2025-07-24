/**
 * Test script to validate manual save state fixes
 * This script tests the crash-resistant save state implementation
 */

import { ManualSaveStateManager } from './manualSaveStates';

// Mock emulator structure for testing
const createMockEmulator = (options: { withCircularRef?: boolean, withLargeArrays?: boolean, withMissingProps?: boolean } = {}) => {
  const mockEmulator: any = {
    paused: false,
    loaded: true,
    faultFound: false,
    pause: () => { mockEmulator.paused = true; },
    play: () => { mockEmulator.paused = false; },
    IOCore: {
      systemStatus: 1,
      cyclesToIterate: 1000,
      cyclesOveriteratedPreviously: 0,
      accumulatedClocks: 50000,
      graphicsClocks: 10000,
      timerClocks: 5000,
      serialClocks: 100,
      nextEventClocks: 2000,
      CPUCyclesTotal: 1000000,
      
      cpu: {
        registers: new Uint32Array(16).fill(0),
        registersUSR: new Uint32Array(16).fill(0),
        registersFIQ: new Uint32Array(16).fill(0),
        registersSVC: new Uint32Array(16).fill(0),
        registersABT: new Uint32Array(16).fill(0),
        registersIRQ: new Uint32Array(16).fill(0),
        registersUND: new Uint32Array(16).fill(0),
        modeFlags: 0x10,
        SPSR: new Uint32Array(6).fill(0),
        triggeredIRQ: false
      },
      
      memory: {
        externalRAM: new Uint8Array(0x40000), // 256KB
        internalRAM: new Uint8Array(0x8000),  // 32KB
        WRAMControlFlags: 0,
        lastBIOSREAD: 0
      },
      
      // Subsystems with potential crash sources
      graphics: options.withLargeArrays ? {
        frameBuffer: new Uint32Array(240 * 160 * 4), // Large array
        currentX: 0,
        currentY: 0,
        LCDTicks: 0
      } : {
        currentX: 0,
        currentY: 0,
        LCDTicks: 0
      },
      
      sound: {
        audioTicks: 0,
        audioResamplerFirstPassFactor: 1.0,
        audioChannelLeftVolumeLevel: 0.5
      },
      
      timer: {
        timer0Counter: 0,
        timer1Counter: 0,
        timer2Counter: 0,
        timer3Counter: 0
      }
    }
  };
  
  // Add circular reference if requested
  if (options.withCircularRef) {
    mockEmulator.IOCore.graphics.circularRef = mockEmulator.IOCore;
  }
  
  // Remove properties if requested
  if (options.withMissingProps) {
    delete mockEmulator.IOCore.cpu.registers;
    delete mockEmulator.IOCore.memory.externalRAM;
  }
  
  return mockEmulator;
};

// Test functions
export async function testSaveStateCreation() {
  console.log('🧪 Testing save state creation...');
  
  try {
    const mockEmulator = createMockEmulator();
    const startTime = Date.now();
    
    const saveState = await ManualSaveStateManager.createSaveState(mockEmulator, 'TestROM');
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    console.log(`✅ Save state created successfully in ${duration}ms`);
    console.log(`📊 Save state size: ${JSON.stringify(saveState).length} bytes`);
    
    // Validate structure
    if (!saveState.cpu || !saveState.memory || !saveState.system) {
      throw new Error('Save state missing critical components');
    }
    
    if (!Array.isArray(saveState.cpu.registers) || saveState.cpu.registers.length !== 16) {
      throw new Error('CPU registers invalid');
    }
    
    if (!Array.isArray(saveState.memory.externalRAM) || saveState.memory.externalRAM.length !== 0x40000) {
      throw new Error('External RAM invalid');
    }
    
    console.log('✅ Save state structure validation passed');
    return true;
    
  } catch (error) {
    console.error('❌ Save state creation failed:', error);
    return false;
  }
}

export async function testSaveStateWithCircularRef() {
  console.log('🧪 Testing save state creation with circular references...');
  
  try {
    const mockEmulator = createMockEmulator({ withCircularRef: true });
    const startTime = Date.now();
    
    const saveState = await ManualSaveStateManager.createSaveState(mockEmulator, 'TestROM');
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    console.log(`✅ Save state with circular refs created in ${duration}ms`);
    
    // Should not crash and should handle circular references
    if (duration > 1000) {
      console.warn('⚠️ Save state creation took longer than expected');
    }
    
    return true;
    
  } catch (error) {
    console.error('❌ Circular ref test failed:', error);
    return false;
  }
}

export async function testSaveStateWithLargeArrays() {
  console.log('🧪 Testing save state creation with large arrays...');
  
  try {
    const mockEmulator = createMockEmulator({ withLargeArrays: true });
    const startTime = Date.now();
    
    const saveState = await ManualSaveStateManager.createSaveState(mockEmulator, 'TestROM');
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    console.log(`✅ Save state with large arrays created in ${duration}ms`);
    
    // Should handle large arrays without excessive processing time
    if (duration > 500) {
      console.warn('⚠️ Large array processing took longer than expected');
    }
    
    return true;
    
  } catch (error) {
    console.error('❌ Large array test failed:', error);
    return false;
  }
}

export async function testSaveStateTimeout() {
  console.log('🧪 Testing save state timeout protection...');
  
  try {
    // Create a mock that will timeout
    const mockEmulator = createMockEmulator();
    
    // Override captureSubsystemState to simulate hanging
    const originalCapture = (ManualSaveStateManager as any).captureSubsystemState;
    (ManualSaveStateManager as any).captureSubsystemState = () => {
      // Simulate a hanging operation
      return new Promise(() => {
        // Never resolves
      });
    };
    
    const startTime = Date.now();
    
    try {
      await ManualSaveStateManager.createSaveState(mockEmulator, 'TestROM');
      console.error('❌ Timeout test failed - should have timed out');
      return false;
    } catch (error) {
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      if (error.message.includes('timed out') && duration >= 5000 && duration < 6000) {
        console.log(`✅ Timeout protection worked correctly (${duration}ms)`);
        return true;
      } else {
        console.error('❌ Timeout test failed - wrong error or timing:', error, duration);
        return false;
      }
    } finally {
      // Restore original function
      (ManualSaveStateManager as any).captureSubsystemState = originalCapture;
    }
    
  } catch (error) {
    console.error('❌ Timeout test setup failed:', error);
    return false;
  }
}

export async function testCompatibilityCheck() {
  console.log('🧪 Testing emulator compatibility checks...');
  
  try {
    // Test valid emulator
    const validEmulator = createMockEmulator();
    if (!ManualSaveStateManager.isEmulatorCompatible(validEmulator)) {
      console.error('❌ Valid emulator marked as incompatible');
      return false;
    }
    
    // Test invalid emulator
    const invalidEmulator = createMockEmulator({ withMissingProps: true });
    if (ManualSaveStateManager.isEmulatorCompatible(invalidEmulator)) {
      console.error('❌ Invalid emulator marked as compatible');
      return false;
    }
    
    // Test null emulator
    if (ManualSaveStateManager.isEmulatorCompatible(null)) {
      console.error('❌ Null emulator marked as compatible');
      return false;
    }
    
    console.log('✅ Compatibility checks working correctly');
    return true;
    
  } catch (error) {
    console.error('❌ Compatibility test failed:', error);
    return false;
  }
}

export async function runAllTests() {
  console.log('🚀 Running all manual save state tests...');
  
  const tests = [
    testSaveStateCreation,
    testCompatibilityCheck,
    testSaveStateWithCircularRef,
    testSaveStateWithLargeArrays,
    testSaveStateTimeout
  ];
  
  let passed = 0;
  let failed = 0;
  
  for (const test of tests) {
    try {
      const result = await test();
      if (result) {
        passed++;
      } else {
        failed++;
      }
    } catch (error) {
      console.error(`❌ Test ${test.name} threw an error:`, error);
      failed++;
    }
    
    // Add delay between tests
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  console.log(`\n📊 Test Results: ${passed} passed, ${failed} failed`);
  
  if (failed === 0) {
    console.log('🎉 All tests passed! Manual save state fixes are working correctly.');
  } else {
    console.log('⚠️ Some tests failed. Please review the fixes.');
  }
  
  return failed === 0;
}

// Export for browser console testing
if (typeof window !== 'undefined') {
  (window as any).testManualSaveStateFixes = {
    runAllTests,
    testSaveStateCreation,
    testCompatibilityCheck,
    testSaveStateWithCircularRef,
    testSaveStateWithLargeArrays,
    testSaveStateTimeout
  };
  
  console.log('🛠️ Manual save state test functions loaded. Run:');
  console.log('- window.testManualSaveStateFixes.runAllTests()');
}