import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { Volume2, VolumeX } from './icons';
import TouchControls from './TouchControls';

interface EmulatorProps {
  romData: ArrayBuffer;
  onEmulatorReady: (emulator: any) => void;
  isPlaying: boolean;
}

const EmulatorComponent: React.FC<EmulatorProps> = ({ romData, onEmulatorReady, isPlaying }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const emulatorRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTouchControls, setShowTouchControls] = useState(true);
  
  const lastRomDataRef = useRef<ArrayBuffer | null>(null);
  const isInitializingRef = useRef(false);
  const emulatorInstanceRef = useRef<any>(null);

  // Detect mobile device
  const isMobile = useMemo(() => {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
           (navigator.maxTouchPoints && navigator.maxTouchPoints > 2);
  }, []);

  useEffect(() => {
    const initializeEmulator = async () => {
      try {
        setIsLoading(true);
        setError(null);

        if (!canvasRef.current || !romData) return;
        
        // Content-based comparison to prevent re-initialization with same ROM data
        const isSameRom = lastRomDataRef.current && 
          lastRomDataRef.current.byteLength === romData.byteLength &&
          (() => {
            const view1 = new Uint8Array(lastRomDataRef.current!);
            const view2 = new Uint8Array(romData);
            for (let i = 0; i < view1.length; i++) {
              if (view1[i] !== view2[i]) return false;
            }
            return true;
          })();
        
        if ((isSameRom && emulatorRef.current) || isInitializingRef.current) {
          setIsLoading(false);
          return;
        }
        
        isInitializingRef.current = true;

        // Load BIOS file
        const biosResponse = await fetch(`${import.meta.env.BASE_URL}gba_bios.bin`);
        if (!biosResponse.ok) {
          throw new Error('Failed to load BIOS file');
        }
        const biosData = await biosResponse.arrayBuffer();
        
        // Load XAudioJS for audio support
        const loadScript = (src: string): Promise<void> => {
          return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = src;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error(`Failed to load script: ${src}`));
            document.head.appendChild(script);
          });
        };
        
        try {
          await loadScript(`${import.meta.env.BASE_URL}resampler.js`);
          await loadScript(`${import.meta.env.BASE_URL}XAudioServer.js`);
          await loadScript(`${import.meta.env.BASE_URL}IodineGBAAudioGlueCode.js`);
          console.log('XAudioJS and patched audio glue loaded successfully');
        } catch (audioScriptError) {
          console.warn('Failed to load XAudioJS scripts:', audioScriptError);
        }
        
        // Dynamically import iodine-gba
        const iodineSetup = await import('iodine-gba');
        
        const canvas = canvasRef.current;
        
        // Don't create audio context yet - wait for user interaction
        
        // Initialize the emulator using the setup function
        const emulator = iodineSetup.default(canvas, {
          audio: false, // Start with audio disabled
          audioVolume: 0.0
        });
        
        
        // Load the BIOS
        emulator.attachBIOS(new Uint8Array(biosData));
        
        // Load the ROM
        emulator.attachROM(new Uint8Array(romData));
        
        // Start the emulator
        emulator.play();
        
        
        emulatorRef.current = emulator;
        emulatorInstanceRef.current = emulator; // Store stable reference
        lastRomDataRef.current = romData;
        onEmulatorReady(emulator);
        setIsLoading(false);
        isInitializingRef.current = false;

        // Set up keyboard controls
        setupKeyboardControls(emulator);
        
      } catch (err) {
        console.error('Failed to initialize emulator:', err);
        setError(err instanceof Error ? err.message : 'Failed to load the game. Please try a different ROM file.');
        setIsLoading(false);
        isInitializingRef.current = false;
      }
    };

    if (romData) {
      initializeEmulator();
    }

    return () => {
      if (emulatorRef.current) {
        emulatorRef.current.pause();
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close();
      }
      lastRomDataRef.current = null;
      isInitializingRef.current = false;
    };
  }, [romData]); // Keep romData dependency but with improved content comparison

  const setupKeyboardControls = (emulator: any) => {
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
      const keyName = keyMap[e.code];
      if (keyName !== undefined) {
        e.preventDefault();
        emulator.keyDown(keyName);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const keyName = keyMap[e.code];
      if (keyName !== undefined) {
        e.preventDefault();
        emulator.keyUp(keyName);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  };


  const toggleMute = useCallback(async () => {
    if (emulatorRef.current) {
      try {
        if (isMuted) {
          if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
            await audioContextRef.current.resume();
          }
          emulatorRef.current.enableAudio();
          emulatorRef.current.changeVolume(1.0);
        } else {
          emulatorRef.current.disableAudio();
          emulatorRef.current.changeVolume(0.0);
        }
        setIsMuted(!isMuted);
      } catch (error) {
        console.error('Failed to toggle mute:', error);
      }
    }
  }, [isMuted]);

  const handleToggleVisibility = useCallback(() => {
    setShowTouchControls(!showTouchControls);
  }, [showTouchControls]);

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
          className={`w-full h-auto max-w-full block ${isMobile ? 'scale-120' : ''}`}
          style={{
            imageRendering: 'pixelated',
            aspectRatio: '3/2',
            transformOrigin: 'top'
          }}
        />
        


      </div>

      {/* External Controls - Below Canvas */}
      <div className="mt-4 flex justify-between items-center">
        {/* Audio Controls */}
        <div className="flex space-x-2">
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

        {/* Status and Mobile Settings */}
        <div className="flex items-center space-x-2">
          {/* Status Indicator */}
          <div className="flex items-center space-x-2 bg-black/50 rounded-full px-3 py-1">
            <div className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`}></div>
            <span className="text-white text-sm font-medium">
              {isPlaying ? 'Playing' : 'Paused'}
            </span>
          </div>

        </div>
      </div>

      {/* Mobile Touch Controls */}
      {isMobile && (
        <TouchControls
          emulator={emulatorRef.current}
          isVisible={showTouchControls}
          onToggleVisibility={handleToggleVisibility}
        />
      )}

      {/* Controls Hint */}
      {!isMobile && (
        <div className="mt-4 text-center">
          <p className="text-white/70 text-sm">
            <span className="font-medium">Controls:</span> Arrow Keys (D-Pad) • Z (A) • X (B) • A (L) • S (R) • Enter (Start) • Shift (Select)
          </p>
        </div>
      )}
      
    </div>
  );
};

// Memoize component to prevent unnecessary re-renders
const Emulator = React.memo(EmulatorComponent, (prevProps, nextProps) => {
  // Check if isPlaying changed
  if (prevProps.isPlaying !== nextProps.isPlaying) return false;
  
  // Check if onEmulatorReady callback changed
  if (prevProps.onEmulatorReady !== nextProps.onEmulatorReady) return false;
  
  // Compare ArrayBuffer content, not reference
  if (prevProps.romData === nextProps.romData) return true;
  if (!prevProps.romData || !nextProps.romData) return false;
  
  if (prevProps.romData.byteLength !== nextProps.romData.byteLength) return false;
  
  const prevView = new Uint8Array(prevProps.romData);
  const nextView = new Uint8Array(nextProps.romData);
  for (let i = 0; i < prevView.length; i++) {
    if (prevView[i] !== nextView[i]) return false;
  }
  
  return true; // Props are equal, skip re-render
});

export default Emulator;
