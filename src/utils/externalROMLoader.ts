import { ROMInfo, getExtendedROMs } from './romLibrary';

// For extended ROMs, we'll load them from a separate releases or CDN endpoint
// Since GitHub Pages has a 1GB limit, we can either:
// 1. Use GitHub Releases for large ROM files
// 2. Use a CDN service like jsDelivr to serve files from GitHub repo
// 3. Include more ROMs in the build (we're only at 211MB/1GB)

export interface LazyROMService {
  loadROM(romInfo: ROMInfo): Promise<{ data: ArrayBuffer; name: string }>;
}

class GitHubReleasesROMService implements LazyROMService {
  private baseURL: string;

  constructor() {
    // Use jsDelivr to serve ROM files from the main branch
    // This allows us to access files without including them in the build
    this.baseURL = 'https://cdn.jsdelivr.net/gh/your-username/gbatest@main/public/';
  }

  async loadROM(romInfo: ROMInfo): Promise<{ data: ArrayBuffer; name: string }> {
    try {
      // Try to load from current deployment first (in case ROM was added to build)
      let response = await fetch(`${window.location.origin}${import.meta.env.BASE_URL}${romInfo.fileName}`);
      
      if (!response.ok) {
        // Fallback to CDN for ROMs not in build
        console.log(`ROM not in build, loading from CDN: ${romInfo.fileName}`);
        response = await fetch(`${this.baseURL}${romInfo.fileName}`);
      }
      
      if (!response.ok) {
        throw new Error(`ROM not available: ${response.status} ${response.statusText}`);
      }
      
      const arrayBuffer = await response.arrayBuffer();
      
      return {
        data: arrayBuffer,
        name: romInfo.name
      };
    } catch (error) {
      console.error('Error loading ROM:', error);
      throw new Error(`Failed to load ${romInfo.name}. This ROM may not be available in the deployment.`);
    }
  }
}

// Alternative: Include all ROMs in build since we have space
class BuildIncludedROMService implements LazyROMService {
  async loadROM(romInfo: ROMInfo): Promise<{ data: ArrayBuffer; name: string }> {
    try {
      // All ROMs are included in the build, just load normally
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
      console.error('Error loading ROM:', error);
      throw new Error(`Failed to load ${romInfo.name}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}

// Use the build-included service since we have plenty of space (211MB < 1GB)
export const lazyROMService = new BuildIncludedROMService();

export async function loadExternalROM(romInfo: ROMInfo): Promise<{ data: ArrayBuffer; name: string }> {
  return lazyROMService.loadROM(romInfo);
}