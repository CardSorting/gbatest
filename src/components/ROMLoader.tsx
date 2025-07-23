import React, { useCallback, useState } from 'react';
import { Gamepad2, Play, FileText, Upload } from './icons';
import { AVAILABLE_ROMS, loadROMFromLibrary, ROMInfo } from '../utils/romLibrary';

interface ROMLoaderProps {
  onROMLoad: (data: ArrayBuffer, name: string) => void;
}

const ROMLoader: React.FC<ROMLoaderProps> = ({ onROMLoad }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const handleLibraryROMLoad = useCallback(async (romInfo: ROMInfo) => {
    setIsLoading(true);
    try {
      const { data, name } = await loadROMFromLibrary(romInfo);
      onROMLoad(data, name);
    } catch (error) {
      console.error('Failed to load ROM from library:', error);
      alert(error instanceof Error ? error.message : 'Failed to load ROM from library');
    } finally {
      setIsLoading(false);
    }
  }, [onROMLoad]);

  const handleFileLoad = useCallback(async (file: File) => {
    setIsLoading(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      onROMLoad(arrayBuffer, file.name);
    } catch (error) {
      console.error('Failed to load ROM file:', error);
      alert(error instanceof Error ? error.message : 'Failed to load ROM file');
    } finally {
      setIsLoading(false);
    }
  }, [onROMLoad]);

  const handleFileInput = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleFileLoad(file);
    }
  }, [handleFileLoad]);

  const handleDrop = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files[0];
    if (file) {
      handleFileLoad(file);
    }
  }, [handleFileLoad]);

  const handleDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
  }, []);

  return (
    <div className="text-center py-16">
      {/* Hero Section */}
      <div className="mb-8">
        <Gamepad2 className="w-16 h-16 text-green-400 mx-auto mb-4" />
        <h2 className="text-3xl font-bold text-white mb-2">GameBoy Advance Emulator</h2>
        <p className="text-white/70 text-lg max-w-md mx-auto">
          Relive your favorite GBA games directly in your browser with this high-performance emulator.
        </p>
      </div>

      {/* ROM Library */}
      <div className="space-y-4">
        <h3 className="text-xl font-semibold text-white mb-4">Select a Game</h3>
        {isLoading ? (
          <div className="space-y-4">
            <div className="w-12 h-12 border-4 border-green-400 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="text-white font-medium">Loading ROM...</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* ROM Library */}
            <div className="grid gap-4">
              {AVAILABLE_ROMS.map((rom) => (
                <div
                  key={rom.fileName}
                  className="bg-white/5 rounded-lg p-4 hover:bg-white/10 transition-colors cursor-pointer border border-white/20 hover:border-green-400/50"
                  onClick={() => handleLibraryROMLoad(rom)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <Gamepad2 className="w-8 h-8 text-green-400" />
                      <div>
                        <h4 className="font-semibold text-white">{rom.name}</h4>
                        <p className="text-white/60 text-sm">{rom.fileName}</p>
                      </div>
                    </div>
                    <div className="text-green-400">
                      <Play className="w-5 h-5" />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Divider */}
            <div className="flex items-center">
              <div className="flex-1 border-t border-white/20"></div>
              <span className="px-3 text-white/60 text-sm">or</span>
              <div className="flex-1 border-t border-white/20"></div>
            </div>

            {/* File Drop Zone */}
            <div
              className={`border-2 border-dashed rounded-lg p-6 transition-colors cursor-pointer ${
                dragOver
                  ? 'border-green-400 bg-green-400/10'
                  : 'border-white/30 hover:border-green-400/50 bg-white/5 hover:bg-white/10'
              }`}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => document.getElementById('rom-file-input')?.click()}
            >
              <div className="flex flex-col items-center space-y-2">
                <Upload className="w-8 h-8 text-green-400" />
                <div className="text-center">
                  <p className="text-white font-medium">Upload your own ROM</p>
                  <p className="text-white/60 text-sm">Drop file here or click to browse</p>
                </div>
                <p className="text-white/40 text-xs">Supports .gba files</p>
              </div>
            </div>

            {/* Hidden File Input */}
            <input
              id="rom-file-input"
              type="file"
              accept=".gba"
              onChange={handleFileInput}
              className="hidden"
            />
          </div>
        )}
      </div>

      {/* Features List */}
      <div className="mt-12 grid md:grid-cols-3 gap-6 text-left">
        <div className="bg-white/5 rounded-lg p-6">
          <div className="w-10 h-10 bg-green-500/20 rounded-lg flex items-center justify-center mb-3">
            <Gamepad2 className="w-5 h-5 text-green-400" />
          </div>
          <h4 className="font-semibold text-white mb-2">Full Compatibility</h4>
          <p className="text-white/60 text-sm">
            Supports all major GBA games with accurate emulation and high performance.
          </p>
        </div>
        
        <div className="bg-white/5 rounded-lg p-6">
          <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center mb-3">
            <Play className="w-5 h-5 text-blue-400" />
          </div>
          <h4 className="font-semibold text-white mb-2">Save States</h4>
          <p className="text-white/60 text-sm">
            Save and load your game progress at any time with instant save states.
          </p>
        </div>
        
        <div className="bg-white/5 rounded-lg p-6">
          <div className="w-10 h-10 bg-purple-500/20 rounded-lg flex items-center justify-center mb-3">
            <FileText className="w-5 h-5 text-purple-400" />
          </div>
          <h4 className="font-semibold text-white mb-2">Browser-Based</h4>
          <p className="text-white/60 text-sm">
            No downloads required. Play directly in your browser with full keyboard support.
          </p>
        </div>
      </div>

      {/* Legal Notice */}
      <div className="mt-8 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
        <p className="text-yellow-200 text-sm">
          <strong>Legal Notice:</strong> Only use ROM files that you legally own. This emulator is for educational and preservation purposes.
        </p>
      </div>
    </div>
  );
};

export default ROMLoader;