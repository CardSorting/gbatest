import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, Volume2, VolumeX } from 'lucide-react';

interface EmulatorProps {
  romData: ArrayBuffer;
  onEmulatorReady: (emulator: any) => void;
  isPlaying: boolean;
}

const Emulator: React.FC<EmulatorProps> = ({ romData, onEmulatorReady, isPlaying }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const emulatorRef = useRef<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const initializeEmulator = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Import GBA.js dynamically
        const gbaModule = await import('gbajs');
        const GBA = gbaModule.default || gbaModule.GBA || gbaModule;
        
        if (!canvasRef.current) return;

        const gba = new GBA();
        const canvas = canvasRef.current;
        
        // Set up canvas context
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Could not get canvas context');
        }

        // Configure emulator
        gba.setCanvas(canvas);
        
        // Load ROM
        const rom = new Uint8Array(romData);
        gba.setRom(rom);
        
        // Set up audio context
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        gba.setAudio(audioContext);
        
        // Start emulation
        gba.runStable();
        
        emulatorRef.current = gba;
        onEmulatorReady(gba);
        setIsLoading(false);

        // Set up keyboard controls
        setupKeyboardControls(gba);
        
      } catch (err) {
        console.error('Failed to initialize emulator:', err);
        setError('Failed to load the game. Please try a different ROM file.');
        setIsLoading(false);
      }
    };

    if (romData) {
      initializeEmulator();
    }

    return () => {
      if (emulatorRef.current) {
        emulatorRef.current.pause();
      }
    };
  }, [romData, onEmulatorReady]);

  const setupKeyboardControls = (gba: any) => {
    const keyMap: { [key: string]: string } = {
      'ArrowUp': 'UP',
      'ArrowDown': 'DOWN',
      'ArrowLeft': 'LEFT',
      'ArrowRight': 'RIGHT',
      'KeyZ': 'A',
      'KeyX': 'B',
      'KeyA': 'L',
      'KeyS': 'R',
      'Enter': 'START',
      'ShiftRight': 'SELECT',
      'ShiftLeft': 'SELECT'
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const button = keyMap[e.code];
      if (button) {
        e.preventDefault();
        gba.keypad.pressButton(gba.keypad[button]);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const button = keyMap[e.code];
      if (button) {
        e.preventDefault();
        gba.keypad.releaseButton(gba.keypad[button]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  };

  const toggleMute = () => {
    if (emulatorRef.current && emulatorRef.current.audio) {
      if (isMuted) {
        emulatorRef.current.audio.masterVolume = 1.0;
      } else {
        emulatorRef.current.audio.masterVolume = 0.0;
      }
      setIsMuted(!isMuted);
    }
  };

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-center">
        <div className="bg-red-500/20 border border-red-500/30 rounded-lg p-6 max-w-md">
          <h3 className="text-lg font-semibold text-red-400 mb-2">Error</h3>
          <p className="text-red-300">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Loading Overlay */}
      {isLoading && (
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm rounded-xl flex items-center justify-center z-10">
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-green-400 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-white font-medium">Loading Game...</p>
          </div>
        </div>
      )}

      {/* Emulator Canvas Container */}
      <div className="relative bg-black rounded-xl overflow-hidden">
        <canvas
          ref={canvasRef}
          width={240}
          height={160}
          className="w-full h-auto max-w-full block"
          style={{
            imageRendering: 'pixelated',
            aspectRatio: '3/2'
          }}
        />
        
        {/* Overlay Controls */}
        <div className="absolute top-4 right-4 flex space-x-2">
          <button
            onClick={toggleMute}
            className="p-2 bg-black/50 hover:bg-black/70 rounded-lg transition-colors"
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? (
              <VolumeX className="w-5 h-5 text-white" />
            ) : (
              <Volume2 className="w-5 h-5 text-white" />
            )}
          </button>
        </div>

        {/* Status Indicator */}
        <div className="absolute bottom-4 left-4">
          <div className="flex items-center space-x-2 bg-black/50 rounded-full px-3 py-1">
            <div className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`}></div>
            <span className="text-white text-sm font-medium">
              {isPlaying ? 'Playing' : 'Paused'}
            </span>
          </div>
        </div>
      </div>

      {/* Controls Hint */}
      <div className="mt-4 text-center">
        <p className="text-white/70 text-sm">
          <span className="font-medium">Controls:</span> Arrow Keys (D-Pad) • Z (A) • X (B) • A (L) • S (R) • Enter (Start) • Shift (Select)
        </p>
      </div>
    </div>
  );
};

export default Emulator;