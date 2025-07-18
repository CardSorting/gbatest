import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { Volume2, VolumeX, Settings, Gamepad2 } from './icons';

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
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTouchControls, setShowTouchControls] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  
  // Batch touch control settings to prevent multiple re-renders
  const [touchSettings, setTouchSettings] = useState({
    opacity: 0.7,
    size: 'medium',
    vibrationEnabled: true,
    showControls: true,
    showSettings: false
  });
  const touchStateRef = useRef<{[key: string]: boolean}>({});
  const touchSettingsRef = useRef(touchSettings); // Stable ref to avoid callback recreation
  const lastRomDataRef = useRef<ArrayBuffer | null>(null);
  const isInitializingRef = useRef(false);
  const audioEnabledRef = useRef(false);
  const audioStateSetRef = useRef(false); // Track if we've set audio state to prevent redundant updates
  const emulatorInstanceRef = useRef<any>(null); // Stable emulator instance reference

  // Keep touch settings ref in sync
  useEffect(() => {
    touchSettingsRef.current = touchSettings;
  }, [touchSettings]);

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
        const biosResponse = await fetch('/gba_bios.bin');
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
          await loadScript('/resampler.js');
          await loadScript('/XAudioServer.js');
          await loadScript('/IodineGBAAudioGlueCode.js');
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
        
        // Enable audio after user interaction (browser requirement)
        const enableAudioOnInteraction = async () => {
          // Prevent multiple audio enablement attempts
          if (audioEnabledRef.current) {
            return;
          }
          
          try {
            console.log('User interaction detected - enabling audio');
            audioEnabledRef.current = true;
            
            // Create audio context if it doesn't exist
            if (!audioContextRef.current) {
              try {
                audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
                console.log('Audio context created on user interaction:', audioContextRef.current.state);
              } catch (audioError) {
                console.warn('Failed to create audio context on interaction:', audioError);
                audioEnabledRef.current = false;
                return;
              }
            }
            
            // Resume audio context if suspended
            if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
              await audioContextRef.current.resume();
              console.log('Audio context resumed from suspended state');
            }
            
            // Enable audio on existing emulator - DON'T recreate it
            if (emulator) {
              try {
                // Try to enable audio on existing emulator
                if (typeof emulator.enableAudio === 'function') {
                  emulator.enableAudio();
                  console.log('Emulator audio enabled');
                }
                
                if (typeof emulator.changeVolume === 'function') {
                  emulator.changeVolume(1.0);
                  console.log('Audio volume set to 1.0');
                }
              } catch (audioEnableError) {
                console.warn('Failed to enable audio on existing emulator:', audioEnableError);
                audioEnabledRef.current = false;
                return;
              }
            }
            
            // Only update state if not already set to prevent unnecessary re-renders
            setAudioEnabled(prev => prev ? prev : true);
            setIsMuted(prev => prev ? false : prev);
            
            // Remove listeners after successful activation  
            if (!isMobile) {
              document.removeEventListener('click', enableAudioOnInteraction);
              document.removeEventListener('keydown', enableAudioOnInteraction);
            }
            
            console.log('Audio successfully activated');
          } catch (audioError) {
            console.error('Failed to enable audio:', audioError);
            audioEnabledRef.current = false;
          }
        };
        
        // Audio will be enabled through touch controls for mobile, or click/keyboard for desktop
        if (!isMobile) {
          document.addEventListener('click', enableAudioOnInteraction);
          document.addEventListener('keydown', enableAudioOnInteraction);
        }
        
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
      audioEnabledRef.current = false;
      audioStateSetRef.current = false;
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

  // Touch control key mapping - constant to avoid recreation
  const TOUCH_KEY_MAP = useMemo(() => ({
    'up': 'UP',
    'down': 'DOWN',
    'left': 'LEFT',
    'right': 'RIGHT',
    'a': 'A',
    'b': 'B',
    'l': 'L',
    'r': 'R',
    'start': 'START',
    'select': 'SELECT'
  } as const), []); // Add 'as const' for even more stability

  // Stable touch control handlers that don't cause re-renders
  const handleTouchStart = useCallback(async (key: string) => {
    if (!emulatorRef.current) return;

    // Enable audio on first touch control interaction for mobile
    if (isMobile && !audioEnabledRef.current && !audioStateSetRef.current) {
      try {
        console.log('Enabling audio from touch control interaction');
        audioEnabledRef.current = true;
        audioStateSetRef.current = true;
        
        if (!audioContextRef.current) {
          audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
        
        if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
          await audioContextRef.current.resume();
        }
        
        if (typeof emulatorRef.current.enableAudio === 'function') {
          emulatorRef.current.enableAudio();
        }
        
        if (typeof emulatorRef.current.changeVolume === 'function') {
          emulatorRef.current.changeVolume(1.0);
        }
        
        // Only update state once to prevent unnecessary re-renders
        setAudioEnabled(true);
        setIsMuted(false);
        
        console.log('Audio enabled from touch control');
      } catch (error) {
        console.warn('Failed to enable audio from touch control:', error);
        audioEnabledRef.current = false;
        audioStateSetRef.current = false;
      }
    }

    if (!touchStateRef.current[key]) {
      touchStateRef.current[key] = true;
      const keyName = TOUCH_KEY_MAP[key as keyof typeof TOUCH_KEY_MAP];
      if (keyName !== undefined) {
        emulatorRef.current.keyDown(keyName);
        
        // Haptic feedback - use ref to avoid state dependency
        if (touchSettingsRef.current.vibrationEnabled && navigator.vibrate) {
          navigator.vibrate(25);
        }
      }
    }
  }, [TOUCH_KEY_MAP, isMobile]); // Removed touchSettings dependency to prevent callback recreation

  const handleTouchEnd = useCallback((key: string) => {
    if (!emulatorRef.current) return;

    if (touchStateRef.current[key]) {
      touchStateRef.current[key] = false;
      const keyName = TOUCH_KEY_MAP[key as keyof typeof TOUCH_KEY_MAP];
      if (keyName !== undefined) {
        emulatorRef.current.keyUp(keyName);
      }
    }
  }, [TOUCH_KEY_MAP]);

  const toggleMute = async () => {
    if (emulatorRef.current) {
      try {
        if (isMuted) {
          if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
            await audioContextRef.current.resume();
          }
          emulatorRef.current.enableAudio();
          emulatorRef.current.changeVolume(1.0);
          console.log('Audio unmuted');
        } else {
          emulatorRef.current.disableAudio();
          emulatorRef.current.changeVolume(0.0);
          console.log('Audio muted');
        }
        setIsMuted(!isMuted);
      } catch (error) {
        console.error('Failed to toggle mute:', error);
      }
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
          {!audioEnabled && (
            <div className="px-3 py-2 bg-yellow-500/50 rounded-lg">
              <span className="text-white text-xs">Touch a control to enable audio</span>
            </div>
          )}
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

          {/* Mobile Settings */}
          {isMobile && (
            <>
              <button
                onClick={() => setShowSettings(!showSettings)}
                className="p-2 bg-black/50 hover:bg-black/70 rounded-lg transition-colors"
                title="Touch Control Settings"
              >
                <Settings className="w-5 h-5 text-white" />
              </button>
              <button
                onClick={() => setShowTouchControls(!showTouchControls)}
                className="p-2 bg-black/50 hover:bg-black/70 rounded-lg transition-colors"
                title={showTouchControls ? 'Hide Controls' : 'Show Controls'}
              >
                <Gamepad2 className="w-5 h-5 text-white" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Touch Control Settings Panel - External */}
      {isMobile && showSettings && (
        <div className="mt-4 bg-black/90 backdrop-blur-sm rounded-xl p-4">
          <div className="space-y-4">
            <h3 className="text-white font-semibold text-sm mb-3">Touch Controls Settings</h3>
            
            <div className="space-y-3">
              <div>
                <label className="text-white text-xs block mb-2">Opacity</label>
                <input
                  type="range"
                  min="0.3"
                  max="1"
                  step="0.1"
                  value={touchSettings.opacity}
                  onChange={(e) => setTouchSettings(prev => ({...prev, opacity: parseFloat(e.target.value)}))}
                  className="w-full accent-green-400"
                />
              </div>
              
              <div>
                <label className="text-white text-xs block mb-2">Size</label>
                <select
                  value={touchSettings.size}
                  onChange={(e) => setTouchSettings(prev => ({...prev, size: e.target.value}))}
                  className="w-full bg-gray-800 text-white rounded p-2 text-xs"
                >
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                </select>
              </div>
              
              <div className="flex items-center justify-between">
                <label className="text-white text-xs">Haptic Feedback</label>
                <button
                  onClick={() => setTouchSettings(prev => ({...prev, vibrationEnabled: !prev.vibrationEnabled}))}
                  className={`w-10 h-6 rounded-full transition-colors ${touchSettings.vibrationEnabled ? 'bg-green-400' : 'bg-gray-600'} relative`}
                >
                  <div className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-transform ${touchSettings.vibrationEnabled ? 'translate-x-5' : 'translate-x-1'}`} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Touch Controls - External Layout */}
      {isMobile && showTouchControls && (
        <div className="mt-4 space-y-4" style={{ opacity: touchSettings.opacity }}>
          {/* Top Row: Shoulder Buttons */}
          <div className="flex justify-between px-4">
            <button
              onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchStart('l'); }}
              onTouchEnd={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchEnd('l'); }}
              onMouseDown={() => handleTouchStart('l')}
              onMouseUp={() => handleTouchEnd('l')}
              onMouseLeave={() => handleTouchEnd('l')}
              className={`px-4 py-2 bg-gray-600/80 hover:bg-gray-600/90 active:bg-gray-600/100 rounded-lg backdrop-blur-sm border border-gray-500/40 touch-manipulation ${
                touchSettings.size === 'small' ? 'text-xs px-2 py-1' : touchSettings.size === 'large' ? 'text-lg px-6 py-3' : 'text-sm px-4 py-2'
              }`}
            >
              <span className="text-white font-semibold">L</span>
            </button>
            
            <button
              onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchStart('r'); }}
              onTouchEnd={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchEnd('r'); }}
              onMouseDown={() => handleTouchStart('r')}
              onMouseUp={() => handleTouchEnd('r')}
              onMouseLeave={() => handleTouchEnd('r')}
              className={`px-4 py-2 bg-gray-600/80 hover:bg-gray-600/90 active:bg-gray-600/100 rounded-lg backdrop-blur-sm border border-gray-500/40 touch-manipulation ${
                touchSettings.size === 'small' ? 'text-xs px-2 py-1' : touchSettings.size === 'large' ? 'text-lg px-6 py-3' : 'text-sm px-4 py-2'
              }`}
            >
              <span className="text-white font-semibold">R</span>
            </button>
          </div>

          {/* Main Controls Row */}
          <div className="flex justify-between items-center px-4">
            {/* D-Pad */}
            <div className={`${touchSettings.size === 'small' ? 'scale-75' : touchSettings.size === 'large' ? 'scale-125' : 'scale-100'}`}>
              <div className="relative w-24 h-24">
                {/* D-Pad Center */}
                <div className="absolute inset-0 bg-gray-800/60 backdrop-blur-sm rounded-lg border border-gray-600/40" />
                
                {/* Up */}
                <button
                  onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchStart('up'); }}
                  onTouchEnd={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchEnd('up'); }}
                  onMouseDown={() => handleTouchStart('up')}
                  onMouseUp={() => handleTouchEnd('up')}
                  onMouseLeave={() => handleTouchEnd('up')}
                  className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-8 bg-white/20 hover:bg-white/30 active:bg-white/40 rounded-t-lg flex items-center justify-center touch-manipulation"
                >
                  <div className="w-0 h-0 border-l-[4px] border-r-[4px] border-b-[6px] border-l-transparent border-r-transparent border-b-white/90" />
                </button>
                
                {/* Down */}
                <button
                  onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchStart('down'); }}
                  onTouchEnd={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchEnd('down'); }}
                  onMouseDown={() => handleTouchStart('down')}
                  onMouseUp={() => handleTouchEnd('down')}
                  onMouseLeave={() => handleTouchEnd('down')}
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-8 bg-white/20 hover:bg-white/30 active:bg-white/40 rounded-b-lg flex items-center justify-center touch-manipulation"
                >
                  <div className="w-0 h-0 border-l-[4px] border-r-[4px] border-t-[6px] border-l-transparent border-r-transparent border-t-white/90" />
                </button>
                
                {/* Left */}
                <button
                  onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchStart('left'); }}
                  onTouchEnd={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchEnd('left'); }}
                  onMouseDown={() => handleTouchStart('left')}
                  onMouseUp={() => handleTouchEnd('left')}
                  onMouseLeave={() => handleTouchEnd('left')}
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-8 h-8 bg-white/20 hover:bg-white/30 active:bg-white/40 rounded-l-lg flex items-center justify-center touch-manipulation"
                >
                  <div className="w-0 h-0 border-t-[4px] border-b-[4px] border-r-[6px] border-t-transparent border-b-transparent border-r-white/90" />
                </button>
                
                {/* Right */}
                <button
                  onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchStart('right'); }}
                  onTouchEnd={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchEnd('right'); }}
                  onMouseDown={() => handleTouchStart('right')}
                  onMouseUp={() => handleTouchEnd('right')}
                  onMouseLeave={() => handleTouchEnd('right')}
                  className="absolute right-0 top-1/2 -translate-y-1/2 w-8 h-8 bg-white/20 hover:bg-white/30 active:bg-white/40 rounded-r-lg flex items-center justify-center touch-manipulation"
                >
                  <div className="w-0 h-0 border-t-[4px] border-b-[4px] border-l-[6px] border-t-transparent border-b-transparent border-l-white/90" />
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className={`flex space-x-3 ${touchSettings.size === 'small' ? 'scale-75' : touchSettings.size === 'large' ? 'scale-125' : 'scale-100'}`}>
              {/* B Button */}
              <button
                onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchStart('b'); }}
                onTouchEnd={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchEnd('b'); }}
                onMouseDown={() => handleTouchStart('b')}
                onMouseUp={() => handleTouchEnd('b')}
                onMouseLeave={() => handleTouchEnd('b')}
                className="w-14 h-14 bg-red-500/40 hover:bg-red-500/50 active:bg-red-500/60 rounded-full backdrop-blur-sm border border-red-400/60 flex items-center justify-center touch-manipulation"
              >
                <span className="text-white font-bold text-base">B</span>
              </button>
              
              {/* A Button */}
              <button
                onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchStart('a'); }}
                onTouchEnd={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchEnd('a'); }}
                onMouseDown={() => handleTouchStart('a')}
                onMouseUp={() => handleTouchEnd('a')}
                onMouseLeave={() => handleTouchEnd('a')}
                className="w-14 h-14 bg-blue-500/40 hover:bg-blue-500/50 active:bg-blue-500/60 rounded-full backdrop-blur-sm border border-blue-400/60 flex items-center justify-center touch-manipulation"
              >
                <span className="text-white font-bold text-base">A</span>
              </button>
            </div>
          </div>

          {/* Bottom Row: Start/Select */}
          <div className="flex justify-center space-x-4">
            <button
              onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchStart('select'); }}
              onTouchEnd={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchEnd('select'); }}
              onMouseDown={() => handleTouchStart('select')}
              onMouseUp={() => handleTouchEnd('select')}
              onMouseLeave={() => handleTouchEnd('select')}
              className={`px-3 py-2 bg-purple-500/40 hover:bg-purple-500/50 active:bg-purple-500/60 rounded-full backdrop-blur-sm border border-purple-400/60 touch-manipulation ${
                touchSettings.size === 'small' ? 'text-xs px-2 py-1' : touchSettings.size === 'large' ? 'text-base px-4 py-3' : 'text-sm px-3 py-2'
              }`}
            >
              <span className="text-white font-medium">SELECT</span>
            </button>
            
            <button
              onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchStart('start'); }}
              onTouchEnd={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchEnd('start'); }}
              onMouseDown={() => handleTouchStart('start')}
              onMouseUp={() => handleTouchEnd('start')}
              onMouseLeave={() => handleTouchEnd('start')}
              className={`px-3 py-2 bg-green-500/40 hover:bg-green-500/50 active:bg-green-500/60 rounded-full backdrop-blur-sm border border-green-400/60 touch-manipulation ${
                touchSettings.size === 'small' ? 'text-xs px-2 py-1' : touchSettings.size === 'large' ? 'text-base px-4 py-3' : 'text-sm px-3 py-2'
              }`}
            >
              <span className="text-white font-medium">START</span>
            </button>
          </div>
        </div>
      )}

      {/* Controls Hint */}
      {!isMobile && (
        <div className="mt-4 text-center">
          <p className="text-white/70 text-sm">
            <span className="font-medium">Controls:</span> Arrow Keys (D-Pad) • Z (A) • X (B) • A (L) • S (R) • Enter (Start) • Shift (Select)
          </p>
        </div>
      )}
      
      {/* Mobile Controls Hint */}
      {isMobile && !showTouchControls && (
        <div className="mt-4 text-center">
          <p className="text-white/70 text-sm">
            <span className="font-medium">Touch controls hidden.</span> Tap the gamepad icon to show them.
          </p>
        </div>
      )}
    </div>
  );
};

// Memoize component to prevent unnecessary re-renders
const Emulator = React.memo(EmulatorComponent, (prevProps, nextProps) => {
  // Only re-render if romData content or isPlaying actually changed
  if (prevProps.isPlaying !== nextProps.isPlaying) return false;
  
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
