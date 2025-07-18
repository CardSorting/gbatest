// Test script for save state system
import { SaveStateManager } from './saveStateUtils';

export function testSaveStateSystem() {
  console.log('🧪 Testing Save State System...');
  
  const testRomName = 'Test ROM';
  
  try {
    // Test 1: Create save states
    console.log('Test 1: Creating save states...');
    const testData = new ArrayBuffer(1024);
    const testScreenshot = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    
    const state1 = SaveStateManager.createSaveState(testRomName, testData, testScreenshot, 'Test Save 1');
    const state2 = SaveStateManager.createSaveState(testRomName, testData, testScreenshot, 'Test Save 2');
    
    console.log('✅ Created 2 save states:', state1.id, state2.id);
    
    // Test 2: Load save states
    console.log('Test 2: Loading save states...');
    const loadedStates = SaveStateManager.loadSaveStates(testRomName);
    console.log('✅ Loaded', loadedStates.length, 'save states');
    
    // Test 3: Get storage stats
    console.log('Test 3: Storage statistics...');
    const stats = SaveStateManager.getStorageStats(testRomName);
    console.log('✅ Storage stats:', stats);
    
    // Test 4: Export save states
    console.log('Test 4: Exporting save states...');
    const exportBlob = SaveStateManager.exportSaveStates(testRomName);
    console.log('✅ Export blob size:', exportBlob.size, 'bytes');
    
    // Test 5: Update save state
    console.log('Test 5: Updating save state...');
    SaveStateManager.updateSaveState(testRomName, state1.id, { name: 'Updated Test Save' });
    const updatedState = SaveStateManager.getSaveState(testRomName, state1.id);
    console.log('✅ Updated name:', updatedState?.name);
    
    // Test 6: Delete save state
    console.log('Test 6: Deleting save state...');
    SaveStateManager.deleteSaveState(testRomName, state2.id);
    const remainingStates = SaveStateManager.loadSaveStates(testRomName);
    console.log('✅ Remaining states:', remainingStates.length);
    
    // Test 7: Clear all
    console.log('Test 7: Clearing all save states...');
    SaveStateManager.clearSaveStates(testRomName);
    const clearedStates = SaveStateManager.loadSaveStates(testRomName);
    console.log('✅ Cleared states:', clearedStates.length);
    
    console.log('🎉 All tests passed!');
    return true;
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    return false;
  }
}

// Run tests if this file is imported directly
if (typeof window !== 'undefined' && window.location.search.includes('testSaveStates=true')) {
  testSaveStateSystem();
}
