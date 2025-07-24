export interface ROMInfo {
  name: string;
  fileName: string;
  path: string;
  size?: number;
}

export const AVAILABLE_ROMS: ROMInfo[] = [
  {
    name: "Pokemon - Emerald Version",
    fileName: "Pokemon - Emerald Version (USA, Europe).gba",
    path: `${import.meta.env.BASE_URL}Pokemon - Emerald Version (USA, Europe).gba`
  }
];

export async function loadROMFromLibrary(romInfo: ROMInfo): Promise<{ data: ArrayBuffer; name: string }> {
  try {
    const response = await fetch(romInfo.path);
    
    if (!response.ok) {
      throw new Error(`Failed to load ROM: ${response.status} ${response.statusText}`);
    }
    
    const arrayBuffer = await response.arrayBuffer();
    
    return {
      data: arrayBuffer,
      name: romInfo.name
    };
  } catch (error) {
    console.error('Error loading ROM from library:', error);
    throw new Error(`Failed to load ${romInfo.name}: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export function getROMByFileName(fileName: string): ROMInfo | undefined {
  return AVAILABLE_ROMS.find(rom => rom.fileName === fileName);
}

export function getROMByName(name: string): ROMInfo | undefined {
  return AVAILABLE_ROMS.find(rom => rom.name === name);
}
