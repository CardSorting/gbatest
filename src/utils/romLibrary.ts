export interface ROMInfo {
  name: string;
  fileName: string;
  path: string;
  size?: number;
  tier: 'essential' | 'popular' | 'extended';
  description?: string;
}

export const AVAILABLE_ROMS: ROMInfo[] = [
  // Essential - Always included in build
  {
    name: "Pokemon - Emerald Version",
    fileName: "Pokemon - Emerald Version (USA, Europe).gba",
    path: `${import.meta.env.BASE_URL}Pokemon - Emerald Version (USA, Europe).gba`,
    tier: 'essential',
    description: "Official Pokemon Emerald - Battle Frontier awaits!"
  },
  {
    name: "Pokemon - Ruby Version",
    fileName: "Pokemon - Ruby Version (USA, Europe) (Rev 2).gba",
    path: `${import.meta.env.BASE_URL}Pokemon - Ruby Version (USA, Europe) (Rev 2).gba`,
    tier: 'essential',
    description: "Official Pokemon Ruby - Team Magma's quest begins!"
  },
  {
    name: "Pokemon - Sapphire Version",
    fileName: "Pokemon - Sapphire Version (USA, Europe) (Rev 2).gba",
    path: `${import.meta.env.BASE_URL}Pokemon - Sapphire Version (USA, Europe) (Rev 2).gba`,
    tier: 'essential',
    description: "Official Pokemon Sapphire - Join Team Aqua's adventure!"
  },

  // Popular - Most requested ROM hacks
  {
    name: "Pokemon Radical Red 4.1",
    fileName: "radicalred 4.1.gba",
    path: `${import.meta.env.BASE_URL}radicalred 4.1.gba`,
    tier: 'popular',
    description: "Challenging Fire Red enhancement with modern mechanics"
  },
  {
    name: "Pokemon Unbound v2.1.1.1",
    fileName: "Pokemon Unbound (v2.1.1.1).gba",
    path: `${import.meta.env.BASE_URL}Pokemon Unbound (v2.1.1.1).gba`,
    tier: 'popular',
    description: "Original story in Borrius region - fully featured hack"
  },
  {
    name: "Pokemon Glazed",
    fileName: "Pokemon Glazed.gba",
    path: `${import.meta.env.BASE_URL}Pokemon Glazed.gba`,
    tier: 'popular',
    description: "Travel through Tunod, Johto & Rankor regions"
  },
  {
    name: "Pokemon Gaia v3.2",
    fileName: "Pokemon_Gaia_v3.2.gba",
    path: `${import.meta.env.BASE_URL}Pokemon_Gaia_v3.2.gba`,
    tier: 'popular',
    description: "Explore the ancient Orbtus region with modern features"
  },
  {
    name: "Pokemon Emerald Rogue v2.0.1a",
    fileName: "Pokemon Emerald Rogue v2.0.1a.gba",
    path: `${import.meta.env.BASE_URL}Pokemon Emerald Rogue v2.0.1a.gba`,
    tier: 'popular',
    description: "Roguelike Pokemon experience with randomized runs"
  },

  // Extended - Additional ROM hacks
  {
    name: "AshGray (Beta v4.6 Unofficial)",
    fileName: "AshGray (Beta v4.6 Unofficial).gba",
    path: `${import.meta.env.BASE_URL}AshGray (Beta v4.6 Unofficial).gba`,
    tier: 'extended',
    description: "Follow Ash's journey from the anime"
  },
  {
    name: "Crystal Legacy",
    fileName: "Crystal Legacy (v1.3.1).gbc",
    path: `${import.meta.env.BASE_URL}Crystal Legacy (v1.3.1).gbc`,
    tier: 'extended',
    description: "Enhanced Pokemon Crystal with modern features"
  },
  {
    name: "Dark Worship ENGLISH COMPLETE",
    fileName: "Dark Worship ENGLISH COMPLETE.gba",
    path: `${import.meta.env.BASE_URL}Dark Worship ENGLISH COMPLETE.gba`,
    tier: 'extended',
    description: "Dark-themed Pokemon adventure"
  },
  {
    name: "Pokemon Big Blue",
    fileName: "Pokemon Big Blue.gba",
    path: `${import.meta.env.BASE_URL}Pokemon Big Blue.gba`,
    tier: 'extended',
    description: "Aquatic-themed Pokemon adventure"
  },
  {
    name: "Pokemon Elite Redux v2.5",
    fileName: "Pokemon Elite Redux v2.5.gba",
    path: `${import.meta.env.BASE_URL}Pokemon Elite Redux v2.5.gba`,
    tier: 'extended',
    description: "Enhanced difficulty and features"
  },
  {
    name: "Pokemon Fire Red Extended v3.5.5",
    fileName: "Pokemon Fire Red Extended v3.5.5.gba",
    path: `${import.meta.env.BASE_URL}Pokemon Fire Red Extended v3.5.5.gba`,
    tier: 'extended',
    description: "Extended Fire Red with additional content"
  },
  {
    name: "Pokemon Fire Red Multiverse v1.6",
    fileName: "Pokemon Fire Red Multiverse v1.6.gba",
    path: `${import.meta.env.BASE_URL}Pokemon Fire Red Multiverse v1.6.gba`,
    tier: 'extended',
    description: "Multiverse storyline with multiple regions"
  },
  {
    name: "Pokemon GS Chronicles v2.7.5",
    fileName: "Pokemon GS Chronicles v2.7.5.gba",
    path: `${import.meta.env.BASE_URL}Pokemon GS Chronicles v2.7.5.gba`,
    tier: 'extended',
    description: "Gold/Silver remake with enhanced features"
  },
  {
    name: "Pokemon Liquid Crystal v3.3.00512",
    fileName: "Pokemon Liquid Crystal (v3.3.00512).gba",
    path: `${import.meta.env.BASE_URL}Pokemon Liquid Crystal (v3.3.00512).gba`,
    tier: 'extended',
    description: "Crystal remake on GBA engine"
  },
  {
    name: "Pokemon Mystery Dungeon - Red Rescue Team",
    fileName: "Pokemon Mystery Dungeon - Red Rescue Team (USA, Australia).gba",
    path: `${import.meta.env.BASE_URL}Pokemon Mystery Dungeon - Red Rescue Team (USA, Australia).gba`,
    tier: 'extended',
    description: "Official Mystery Dungeon game"
  },
  {
    name: "Pokemon Pinball - Ruby & Sapphire",
    fileName: "Pokemon Pinball - Ruby & Sapphire (USA).gba",
    path: `${import.meta.env.BASE_URL}Pokemon Pinball - Ruby & Sapphire (USA).gba`,
    tier: 'extended',
    description: "Official Pokemon Pinball game"
  },
  {
    name: "Pokemon Sword and Shield Ultimate GBA v3.1.5",
    fileName: "Pokemon Sword and Shield Ultimate GBA v3.1.5 English.gba",
    path: `${import.meta.env.BASE_URL}Pokemon Sword and Shield Ultimate GBA v3.1.5 English.gba`,
    tier: 'extended',
    description: "Sword/Shield demake for GBA"
  },
  {
    name: "Pokemon Team Rocket Edition + Johto DLC",
    fileName: "Pokemon Team Rocket Edition + Johto DLC.gba",
    path: `${import.meta.env.BASE_URL}Pokemon Team Rocket Edition + Johto DLC.gba`,
    tier: 'extended',
    description: "Play as Team Rocket members"
  },
  {
    name: "Pokemon The Last Renoval Red Ultimate",
    fileName: "Pokemon The Last Renoval Red Ultimate.gba",
    path: `${import.meta.env.BASE_URL}Pokemon The Last Renoval Red Ultimate.gba`,
    tier: 'extended',
    description: "Ultimate Fire Red enhancement"
  },
  {
    name: "Pokemon Ultimate Fusion",
    fileName: "Pokemon Ultimate Fusion.gba",
    path: `${import.meta.env.BASE_URL}Pokemon Ultimate Fusion.gba`,
    tier: 'extended',
    description: "Pokemon fusion mechanics and battles"
  },
  {
    name: "Pokemon Ultra Shiny Gold Sigma v1.5.0",
    fileName: "Pokemon Ultra Shiny Gold Sigma Completo 1.5.0.gba",
    path: `${import.meta.env.BASE_URL}Pokemon Ultra Shiny Gold Sigma Completo 1.5.0.gba`,
    tier: 'extended',
    description: "Enhanced Gold remake with additional regions"
  },
  {
    name: "Pokemon Quetzal English Alpha 8 v2",
    fileName: "PokemonQuetzalEnglishAlpha8v2.gba",
    path: `${import.meta.env.BASE_URL}PokemonQuetzalEnglishAlpha8v2.gba`,
    tier: 'extended',
    description: "Multiplayer Pokemon experience"
  },
  {
    name: "Pokemon Scarlet, Violet & Indigo [COMPLETE]",
    fileName: "Pok‚mon Scarlet,Violet & Indigo[COMPLETE].gba",
    path: `${import.meta.env.BASE_URL}Pok‚mon Scarlet,Violet & Indigo[COMPLETE].gba`,
    tier: 'extended',
    description: "Scarlet/Violet inspired GBA adventure"
  },
  {
    name: "Pokemon Fire Red Adventure Red Beta 15",
    fileName: "U_FR_Adventure_Red_Beta_15_Expansion_Fix_Patch_C.gba",
    path: `${import.meta.env.BASE_URL}U_FR_Adventure_Red_Beta_15_Expansion_Fix_Patch_C.gba`,
    tier: 'extended',
    description: "Adventure-focused Fire Red enhancement"
  },
  {
    name: "Kosmo",
    fileName: "kosmo.gba",
    path: `${import.meta.env.BASE_URL}kosmo.gba`,
    tier: 'extended',
    description: "Space-themed Pokemon adventure"
  },
  {
    name: "Pokemon Light Platinum Final",
    fileName: "pokemon_light_platinum_final.gba",
    path: `${import.meta.env.BASE_URL}pokemon_light_platinum_final.gba`,
    tier: 'extended',
    description: "Journey through Zhery and Lauren regions"
  },
  {
    name: "Pokemon Prism v0.95.0254",
    fileName: "pokeprism (v0.95.0254).gbc",
    path: `${import.meta.env.BASE_URL}pokeprism (v0.95.0254).gbc`,
    tier: 'extended',
    description: "Enhanced Crystal with new regions and features"
  },

  // Classic Game Boy/Game Boy Color Pokemon Games
  {
    name: "Pocket Monsters - Green Version - English Edition",
    fileName: "Pocket Monsters - Green Version - English Edition (Taiwan) (En) (Pirate).gb",
    path: `${import.meta.env.BASE_URL}Pocket Monsters - Green Version - English Edition (Taiwan) (En) (Pirate).gb`,
    tier: 'extended',
    description: "English translation of Pokemon Green Version"
  },
  {
    name: "Pokemon - Blue Version",
    fileName: "Pokemon - Blue Version (USA, Europe) (SGB Enhanced).gb",
    path: `${import.meta.env.BASE_URL}Pokemon - Blue Version (USA, Europe) (SGB Enhanced).gb`,
    tier: 'extended',
    description: "Classic Pokemon Blue Version for Game Boy"
  },
  {
    name: "Pokemon - Crystal Version",
    fileName: "Pokemon - Crystal Version (USA).gbc",
    path: `${import.meta.env.BASE_URL}Pokemon - Crystal Version (USA).gbc`,
    tier: 'extended',
    description: "Official Pokemon Crystal Version"
  },
  {
    name: "Pokemon - Gold Version",
    fileName: "Pokemon - Gold Version (USA, Europe) (SGB Enhanced) (GB Compatible).gbc",
    path: `${import.meta.env.BASE_URL}Pokemon - Gold Version (USA, Europe) (SGB Enhanced) (GB Compatible).gbc`,
    tier: 'extended',
    description: "Classic Pokemon Gold Version"
  },
  {
    name: "Pokemon - Red Version",
    fileName: "Pokemon - Red Version (USA, Europe) (SGB Enhanced).gb",
    path: `${import.meta.env.BASE_URL}Pokemon - Red Version (USA, Europe) (SGB Enhanced).gb`,
    tier: 'extended',
    description: "The original Pokemon Red Version"
  },
  {
    name: "Pokemon - Yellow Version - Special Pikachu Edition",
    fileName: "Pokemon - Yellow Version - Special Pikachu Edition (USA, Europe) (1999-02-22) (Beta) (CGB+SGB Enhanced).gb",
    path: `${import.meta.env.BASE_URL}Pokemon - Yellow Version - Special Pikachu Edition (USA, Europe) (1999-02-22) (Beta) (CGB+SGB Enhanced).gb`,
    tier: 'extended',
    description: "Special Pikachu Edition with enhanced features"
  },
  {
    name: "Pokemon Pinball",
    fileName: "Pokemon Pinball (USA, Australia) (Rumble Version) (SGB Enhanced) (GB Compatible).gbc",
    path: `${import.meta.env.BASE_URL}Pokemon Pinball (USA, Australia) (Rumble Version) (SGB Enhanced) (GB Compatible).gbc`,
    tier: 'extended',
    description: "Original Pokemon Pinball with rumble support"
  },
  {
    name: "Pokemon Puzzle Challenge",
    fileName: "Pokemon Puzzle Challenge (USA, Australia).gbc",
    path: `${import.meta.env.BASE_URL}Pokemon Puzzle Challenge (USA, Australia).gbc`,
    tier: 'extended',
    description: "Pokemon-themed puzzle game"
  },
  {
    name: "Pokemon Trading Card Game",
    fileName: "Pokemon Trading Card Game (Europe) (En,Fr,De) (Rev 1) (SGB Enhanced) (GB Compatible).gbc",
    path: `${import.meta.env.BASE_URL}Pokemon Trading Card Game (Europe) (En,Fr,De) (Rev 1) (SGB Enhanced) (GB Compatible).gbc`,
    tier: 'extended',
    description: "Official Pokemon Trading Card Game"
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

export function getROMsByTier(tier: 'essential' | 'popular' | 'extended'): ROMInfo[] {
  return AVAILABLE_ROMS.filter(rom => rom.tier === tier);
}

export function getEssentialROMs(): ROMInfo[] {
  return getROMsByTier('essential');
}

export function getPopularROMs(): ROMInfo[] {
  return getROMsByTier('popular');
}

export function getExtendedROMs(): ROMInfo[] {
  return getROMsByTier('extended');
}

export function getBuildIncludedROMs(): ROMInfo[] {
  return [...getEssentialROMs(), ...getPopularROMs()];
}
