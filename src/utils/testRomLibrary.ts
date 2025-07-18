import { AVAILABLE_ROMS, loadROMFromLibrary } from './romLibrary';

export async function testROMLibrary() {
  console.log('Testing ROM Library...');
  console.log('Available ROMs:', AVAILABLE_ROMS);
  
  if (AVAILABLE_ROMS.length === 0) {
    console.error('No ROMs available in library');
    return false;
  }
  
  const testROM = AVAILABLE_ROMS[0];
  console.log('Testing ROM:', testROM.name);
  
  try {
    const result = await loadROMFromLibrary(testROM);
    console.log('ROM loaded successfully:', {
      name: result.name,
      dataSize: result.data.byteLength
    });
    return true;
  } catch (error) {
    console.error('Failed to load ROM:', error);
    return false;
  }
}