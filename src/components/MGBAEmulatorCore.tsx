import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef, useCallback } from 'react';
import { MGBASaveStateManager, MGBASaveState } from '../utils/mgbaSaveStates';
import { useTimingMonitor } from '../utils/testTimingStability';
import mGBA from '@thenick775/mgba-wasm';

interface MGBAEmulatorCoreProps {
  romData: ArrayBuffer;
  romName: string;
  isPlaying: boolean;
  onReady?: (emulator: any) => void;
  onInGameSave?: () => void;
}

export interface MGBAEmulatorCoreRef {
  emulator: any;
  sendKey: (action: 'keyDown' | 'keyUp', keyName: string) => void;
  createSaveState: (slot: number, name?: string) => Promise<MGBASaveState>;
  loadSaveState: (slot: number) => Promise<void>;
  getSaveStates: () => Promise<any[]>;
}

const MGBAEmulatorCore = forwardRef<MGBAEmulatorCoreRef, MGBAEmulatorCoreProps>(({ 
  romData, 
  romName, 
  isPlaying, 
  onReady, 
  onInGameSave 
}, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const emulatorRef = useRef<any>(null);
  const mgbaInstanceRef = useRef<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const lastRomDataRef = useRef<ArrayBuffer | null>(null);
  const isInitializingRef = useRef(false);
  const componentIdRef = useRef(`MGBACore-${Math.random().toString(36).substring(2, 11)}`);
  const onReadyCallbackRef = useRef(onReady);
  const onInGameSaveCallbackRef = useRef(onInGameSave);
  
  // Update callback refs but don't trigger re-initialization
  onReadyCallbackRef.current = onReady;
  onInGameSaveCallbackRef.current = onInGameSave;

  // Create save state with screenshot
  const createSaveState = useCallback(async (slot: number, name?: string) => {
    if (!mgbaInstanceRef.current || !emulatorRef.current) {
      throw new Error('Emulator not ready');
    }

    let screenshot: string | undefined;
    try {
      if (canvasRef.current) {
        screenshot = canvasRef.current.toDataURL('image/png');
      }
    } catch (error) {
      console.warn('Failed to capture screenshot:', error);
    }

    return MGBASaveStateManager.createSaveState(
      emulatorRef.current,
      romName,
      slot,
      screenshot,
      name
    );
  }, [romName]);

  // Load save state
  const loadSaveState = useCallback(async (slot: number) => {
    if (!mgbaInstanceRef.current || !emulatorRef.current) {
      throw new Error('Emulator not ready');
    }

    const saveStates = await MGBASaveStateManager.loadSaveStates(romName);
    const saveState = saveStates.find(s => s.slot === slot);
    
    if (!saveState) {
      throw new Error(`No save state found in slot ${slot}`);
    }

    return MGBASaveStateManager.loadSaveState(emulatorRef.current, saveState);
  }, [romName]);

  // Get all save states
  const getSaveStates = useCallback(async () => {
    return MGBASaveStateManager.loadSaveStates(romName);
  }, [romName]);

  // Expose methods to parent via ref
  useImperativeHandle(ref, () => ({
    emulator: emulatorRef.current,
    sendKey: (action: 'keyDown' | 'keyUp', keyName: string) => {
      if (!emulatorRef.current) {
        if (import.meta.env.DEV) {
          console.warn('❌ sendKey called but emulator not ready');
        }
        return;
      }

      try {
        if (import.meta.env.DEV) {
          console.log(`🎮 MGBACore sendKey: ${action} ${keyName}`);
        }
        
        if (action === 'keyDown') {
          emulatorRef.current.buttonPress(keyName);
        } else {
          emulatorRef.current.buttonUnpress(keyName);
        }
      } catch (error) {
        console.error(`🎮 MGBACore - Error in sendKey ${action} ${keyName}:`, error);
      }
    },
    createSaveState,
    loadSaveState,
    getSaveStates
  }), [createSaveState, loadSaveState, getSaveStates]);

  useEffect(() => {
    let keyboardCleanup: (() => void) | undefined;
    
    const initializeEmulator = async () => {
      try {
        setIsLoading(true);
        setError(null);

        if (!canvasRef.current || !romData) return;
        
        // Improved stability: prevent re-initialization with same ROM data
        const isSameRom = lastRomDataRef.current && 
          lastRomDataRef.current.byteLength === romData.byteLength &&
          emulatorRef.current && mgbaInstanceRef.current;
        
        if (isSameRom || isInitializingRef.current) {
          setIsLoading(false);
          if (onReadyCallbackRef.current && emulatorRef.current) {
            onReadyCallbackRef.current(emulatorRef.current);
          }
          return;
        }
        
        // Clean up existing emulator to prevent timing conflicts
        if (emulatorRef.current && mgbaInstanceRef.current) {
          try {
            emulatorRef.current.pause();
            // Allow more time for cleanup before reinitializing to prevent timing conflicts
            await new Promise(resolve => setTimeout(resolve, 200));
          } catch (error) {
            console.warn('Error during emulator cleanup:', error);
          }
        }
        
        isInitializingRef.current = true;

        // Import mGBA WASM module
        const mGBAModule = await import('@thenick775/mgba-wasm');
        
        // Initialize mGBA with canvas
        const canvas = canvasRef.current;
        
        // Configure mGBA module with stable timing settings
        const Module = {
          canvas: canvas,
          noInitialRun: false, // Allow Emscripten to run main loop
          print: (text: string) => {}, // Disable print logging
          printErr: (text: string) => console.error('mGBA:', text),
          onRuntimeInitialized: () => {},
          locateFile: (path: string, scriptDirectory: string) => {
            // Ensure WASM files are loaded from the correct path
            return scriptDirectory + path;
          },
          // FIXED: More stable timing settings to prevent acceleration conflicts
          videoSync: true,           // Enable frame limiting for stable timing
          audioSync: true,           // Enable audio sync for stable timing
          frameSkip: 0,              // No frame skipping
          timestepSync: true         // Enable timestep sync for stable timing
        };

        // Create mGBA instance
        const mgbaInstance = await mGBAModule.default(Module);
        mgbaInstanceRef.current = mgbaInstance;

        // The mgbaInstance IS the emulator - no wrapper needed
        emulatorRef.current = mgbaInstance;
        
        // Set proper emulation speed after initialization with stable settings
        try {
          // Use stable GBA frame rate without custom timing that could cause conflicts
          (mgbaInstance as any).setFPSTarget(59.7275); // GBA native frame rate
          (mgbaInstance as any).enableAudio();
          // FIXED: Set volume to a stable level to prevent timing issues
          (mgbaInstance as any).changeVolume(0.8);
        } catch (error) {
          console.warn('Could not set timing settings:', error);
        }

        // Initialize mGBA file system
        await mgbaInstance.FSInit();

        // Initialize save state manager first
        await MGBASaveStateManager.initializeDB();

        // Restore all save state files to mGBA's file system
        // This is critical for persistence across reinitializations
        await MGBASaveStateManager.restoreAllSaveStatesToMGBA(mgbaInstance, romName);

        // Upload ROM to mGBA
        const romFileName = romName.endsWith('.gba') ? romName : `${romName}.gba`;
        const romFile = new File([romData], romFileName, { type: 'application/octet-stream' });
        
        await new Promise<void>((resolve, reject) => {
          try {
            mgbaInstance.uploadRom(romFile, () => {
              // FIXED: Increased delay to ensure main loop is fully ready
              setTimeout(() => {
                try {
                  // Load the game with the correct full path
                  const gamePath = mgbaInstance.filePaths().gamePath;
                  const fullRomPath = `${gamePath}/${romFile.name}`;
                  
                  const success = mgbaInstance.loadGame(fullRomPath);
                  
                  if (!success) {
                    reject(new Error(`Failed to start the game. loadGame returned: ${success}`));
                    return;
                  }
                  
                  resolve();
                } catch (error) {
                  console.error('❌ Error in loadGame:', error);
                  reject(error);
                }
              }, 150); // Increased delay to ensure main loop scheduler is fully ready
            });
          } catch (error) {
            console.error('❌ Error uploading ROM:', error);
            reject(error);
          }
        });

        // Enable keyboard input
        mgbaInstance.toggleInput(true);

        // Set up real-time monitoring for all save states created during gameplay
        MGBASaveStateManager.setupRealTimeMonitoring(mgbaInstance, romName);

        // Try to auto-restore the most recent save state
        try {
          const restored = await MGBASaveStateManager.autoRestoreMostRecent(mgbaInstance, romName);
        } catch (error) {
          console.warn('Failed to auto-restore save state:', error);
        }

        lastRomDataRef.current = romData;
        setIsLoading(false);
        isInitializingRef.current = false;

        // Set up keyboard controls
        keyboardCleanup = setupKeyboardControls();
        
        // Notify parent that emulator is ready
        if (onReadyCallbackRef.current) {
          onReadyCallbackRef.current(mgbaInstance);
        }
        
      } catch (err) {
        console.error('❌ Failed to initialize mGBA emulator:', err);
        setError(err instanceof Error ? err.message : 'Failed to load the game. Please try again.');
        setIsLoading(false);
        isInitializingRef.current = false;
      }
    };

    const setupKeyboardControls = () => {
      if (!emulatorRef.current) return;

      const keyMap: { [key: string]: string } = {
        'ArrowUp': 'UP',
        'ArrowDown': 'DOWN',
        'ArrowLeft': 'LEFT',
        'ArrowRight': 'RIGHT',
        'KeyX': 'A',      // X for A button (like gbajs3-master)
        'KeyZ': 'B',      // Z for B button (like gbajs3-master)
        'KeyA': 'L',      // A for L shoulder (like gbajs3-master)
        'KeyS': 'R',      // S for R shoulder (like gbajs3-master)
        'Enter': 'START',
        'ShiftLeft': 'SELECT',
        'ShiftRight': 'SELECT'
      };

      // Track pressed keys to prevent stuck keys
      const pressedKeys = new Set<string>();

      const handleKeyDown = (e: KeyboardEvent) => {
        const keyName = keyMap[e.code];
        if (keyName !== undefined && emulatorRef.current && !pressedKeys.has(keyName)) {
          e.preventDefault();
          try {
            pressedKeys.add(keyName);
            emulatorRef.current.buttonPress(keyName);
            if (import.meta.env.DEV) {
              console.log(`⌨️ MGBACore keyboard - Key down: ${keyName}`);
            }
          } catch (error) {
            console.error(`⌨️ MGBACore - Error in keyboard keyDown ${keyName}:`, error);
            pressedKeys.delete(keyName); // Remove from set on error
          }
        }
      };

      const handleKeyUp = (e: KeyboardEvent) => {
        const keyName = keyMap[e.code];
        if (keyName !== undefined && emulatorRef.current && pressedKeys.has(keyName)) {
          e.preventDefault();
          try {
            pressedKeys.delete(keyName);
            emulatorRef.current.buttonUnpress(keyName);
            if (import.meta.env.DEV) {
              console.log(`⌨️ MGBACore keyboard - Key up: ${keyName}`);
            }
          } catch (error) {
            console.error(`⌨️ MGBACore - Error in keyboard keyUp ${keyName}:`, error);
          }
        }
      };

      // Handle window blur to release all keys (prevents stuck keys when alt-tabbing)
      const handleWindowBlur = () => {
        if (emulatorRef.current && pressedKeys.size > 0) {
          if (import.meta.env.DEV) {
            console.log(`⌨️ MGBACore - Releasing ${pressedKeys.size} keys due to window blur`);
          }
          pressedKeys.forEach(keyName => {
            try {
              emulatorRef.current.buttonUnpress(keyName);
            } catch (error) {
              console.error(`⌨️ MGBACore - Error releasing key ${keyName} on blur:`, error);
            }
          });
          pressedKeys.clear();
        }
      };

      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('keyup', handleKeyUp);
      window.addEventListener('blur', handleWindowBlur);

      return () => {
        // Release all pressed keys on cleanup
        if (emulatorRef.current && pressedKeys.size > 0) {
          if (import.meta.env.DEV) {
            console.log(`⌨️ MGBACore - Cleanup releasing ${pressedKeys.size} keys`);
          }
          pressedKeys.forEach(keyName => {
            try {
              emulatorRef.current.buttonUnpress(keyName);
            } catch (error) {
              console.error(`⌨️ MGBACore - Error releasing key ${keyName} on cleanup:`, error);
            }
          });
          pressedKeys.clear();
        }
        
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
        window.removeEventListener('blur', handleWindowBlur);
      };
    };

    if (romData) {
      initializeEmulator();
    }

    return () => {
      console.log(`🧹 ${componentIdRef.current} - Cleanup`);
      if (keyboardCleanup) {
        keyboardCleanup();
      }
      if (emulatorRef.current) {
        try {
          emulatorRef.current.pause();
        } catch (error) {
          console.warn('Error pausing emulator:', error);
        }
      }
      lastRomDataRef.current = null;
      isInitializingRef.current = false;
    };
  }, [romData]); // Remove onReady from dependencies to prevent re-initialization

  // Handle play/pause state changes
  useEffect(() => {
    if (!emulatorRef.current) return;

    try {
      if (isPlaying) {
        emulatorRef.current.resume();
      } else {
        emulatorRef.current.pause();
      }
    } catch (error) {
      console.warn('Error changing play/pause state:', error);
    }
  }, [isPlaying]);

  // FIXED: Add stability check to prevent timing conflicts
  useEffect(() => {
    // Ensure emulator timing remains stable after initialization
    if (emulatorRef.current && !isLoading) {
      try {
        // Re-apply stable timing settings periodically to prevent drift
        const stabilizeTiming = () => {
          if (emulatorRef.current) {
            try {
              (emulatorRef.current as any).setFPSTarget(59.7275);
            } catch (error) {
              // Ignore timing errors to prevent crashes
            }
          }
        };
        
        // Stabilize timing every 5 seconds to prevent drift
        const timingInterval = setInterval(stabilizeTiming, 5000);
        
        return () => {
          clearInterval(timingInterval);
        };
      } catch (error) {
        console.warn('Error setting up timing stabilization:', error);
      }
    }
  }, [isLoading]);

  // Monitor for auto-saves (placeholder - mGBA handles this internally)
  useEffect(() => {
    if (!isPlaying) return;

    // mGBA auto-saves to its internal file system
    // We can trigger our callback when we detect saves
    const autoSaveInterval = setInterval(() => {
      if (emulatorRef.current && onInGameSaveCallbackRef.current) {
        onInGameSaveCallbackRef.current();
      }
    }, 10000); // Check every 10 seconds

    return () => clearInterval(autoSaveInterval);
  }, [isPlaying]); // Remove onInGameSave from dependencies

  // FIXED: Add timing monitor for debugging
  useTimingMonitor(emulatorRef.current, isPlaying);

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-center">
        <div className="bg-red-500/20 border border-red-500/30 rounded-lg p-6 max-w-md">
          <h3 className="text-lg font-semibold text-red-400 mb-2">Error</h3>
          <p className="text-red-300">{error}</p>
          <p className="text-sm text-red-400 mt-2">
            Make sure your browser supports WebAssembly and SharedArrayBuffer.
          </p>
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
            <p className="text-white font-medium">Loading mGBA...</p>
            <p className="text-sm text-white/60 mt-1">Initializing WebAssembly</p>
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
    </div>
  );
});

MGBAEmulatorCore.displayName = 'MGBAEmulatorCore';

export default React.memo(MGBAEmulatorCore, (prevProps, nextProps) => {
  // Check if romData reference changed
  if (prevProps.romData !== nextProps.romData) {
    return false;
  }
  
  // Check if isPlaying changed
  if (prevProps.isPlaying !== nextProps.isPlaying) {
    return false;
  }
  
  // Don't check onReady and onInGameSave callbacks since we use refs now
  
  return true;
});
