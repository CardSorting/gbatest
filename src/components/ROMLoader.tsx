import React, { useCallback, useState } from 'react';
import { Gamepad2, Play, FileText } from './icons';
import { AVAILABLE_ROMS, loadROMFromLibrary, ROMInfo } from '../utils/romLibrary';

interface ROMLoaderProps {
  onROMLoad: (data: ArrayBuffer, name: string) => void;
}

const ROMLoader: React.FC<ROMLoaderProps> = ({ onROMLoad }) => {
  const [isLoading, setIsLoading] = useState(false);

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

  return (
    <div className="text-center py-16">
      {/* Hero Section */}
      <div className="mb-8">
        <Gamepad2 className="w-16 h-16 text-green-400 mx-auto mb-4" />
        <h2 className="text-3xl font-bold text-white mb-2">Egg Plays Game Hub</h2>
        <p className="text-white/70 text-lg max-w-md mx-auto">
          Welcome to the Egg Plays Game Hub! Select a game from our library to start playing. Enjoy a seamless gaming experience with full compatibility and browser-based access.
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
        )}
      </div>

      {/* Features List */}
      <div className="mt-12 grid md:grid-cols-3 gap-6 text-left">
        <div className="bg-white/5 rounded-lg p-6">
          <div className="w-10 h-10 bg-green-500/20 rounded-lg flex items-center justify-center mb-3">
            <Gamepad2 className="w-5 h-5 text-green-400" />
          </div>
          <h4 className="font-semibold text-white mb-2">Ready To Play</h4>
          <p className="text-white/60 text-sm">
            All games are pre-configured and ready to play. Just select a game and start enjoying!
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
          <strong>Legal Notice:</strong> This game station is for educational and preservation purposes.
        </p>
      </div>
    </div>
  );
};

export default ROMLoader;