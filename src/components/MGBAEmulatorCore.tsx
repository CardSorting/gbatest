import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef, useCallback } from 'react';
import { MGBASaveStateManager, MGBASaveState } from '../utils/mgbaSaveStates';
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

  // COMPREHENSIVE RENDER DEBUGGING
  const renderCountRef = useRef(0);
  const prevPropsRef = useRef({ romData, romName, isPlaying, onReady, onInGameSave });
  const prevStateRef = useRef({ isLoading, error });
  
  renderCountRef.current++;
  
  if (import.meta.env.DEV) {
    // Track what caused this render
    let renderCauses = [];
    if (prevPropsRef.current.romData !== romData) renderCauses.push('romData ref changed');
    if (prevPropsRef.current.romName !== romName) renderCauses.push('romName changed');
    if (prevPropsRef.current.isPlaying !== isPlaying) renderCauses.push(`isPlaying: ${prevPropsRef.current.isPlaying} → ${isPlaying}`);
    if (prevPropsRef.current.onReady !== onReady) renderCauses.push('onReady ref changed');
    if (prevPropsRef.current.onInGameSave !== onInGameSave) renderCauses.push('onInGameSave ref changed');
    if (prevStateRef.current.isLoading !== isLoading) renderCauses.push(`isLoading: ${prevStateRef.current.isLoading} → ${isLoading}`);
    if (prevStateRef.current.error !== error) renderCauses.push('error changed');
    
    const renderCause = renderCauses.length > 0 ? renderCauses.join(', ') : 
                       renderCountRef.current === 1 ? 'initial render' : 'unknown trigger';
    
    console.group(`🎮 ${componentIdRef.current} - RENDER #${renderCountRef.current}`);
    console.log(`📍 Render Cause: ${renderCause}`);
    console.log(`📊 Props:`, { 
      romDataLength: romData?.byteLength || 0,
      romName,
      isPlaying,
      hasOnReady: !!onReady,
      hasOnInGameSave: !!onInGameSave
    });
    console.log(`📊 State:`, { isLoading, error: !!error });
    console.groupEnd();
    
    prevPropsRef.current = { romData, romName, isPlaying, onReady, onInGameSave };
    prevStateRef.current = { isLoading, error };
  }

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
      console.log(`🚀 ${componentIdRef.current} - Starting mGBA initialization`);
      
      try {
        setIsLoading(true);
        setError(null);

        if (!canvasRef.current || !romData) return;
        
        // Improved stability: prevent re-initialization with same ROM data
        const isSameRom = lastRomDataRef.current && 
          lastRomDataRef.current.byteLength === romData.byteLength &&
          emulatorRef.current && mgbaInstanceRef.current;
        
        if (isSameRom || isInitializingRef.current) {
          console.log('⏭️ Skipping initialization - same ROM or already initializing');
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
            // Allow some time for cleanup before reinitializing
            await new Promise(resolve => setTimeout(resolve, 100));
          } catch (error) {
            console.warn('Error during emulator cleanup:', error);
          }
        }
        
        isInitializingRef.current = true;

        // Import mGBA WASM module
        console.log('📦 Loading mGBA WASM module...');
        const mGBAModule = await import('@thenick775/mgba-wasm');
        
        // Initialize mGBA with canvas
        const canvas = canvasRef.current;
        
        // Configure mGBA module with initial settings
        const Module = {
          canvas: canvas,
          noInitialRun: false, // Allow Emscripten to run main loop
          print: (text: string) => console.log('mGBA:', text),
          printErr: (text: string) => console.error('mGBA:', text),
          onRuntimeInitialized: () => {
            console.log('✅ mGBA runtime initialized');
          },
          locateFile: (path: string, scriptDirectory: string) => {
            // Ensure WASM files are loaded from the correct path
            return scriptDirectory + path;
          },
          // Stable timing settings to prevent acceleration on re-renders
          videoSync: false,          // Disable frame limiting to prevent timing conflicts
          audioSync: false,          // Disable audio sync initially
          frameSkip: 0,
          // Don't set custom FPS target - let mGBA use its defaults
          timestepSync: false        // Disable custom timestep to prevent timing conflicts
        };

        // Create mGBA instance
        console.log('🔧 Creating mGBA instance...');
        const mgbaInstance = await mGBAModule.default(Module);
        mgbaInstanceRef.current = mgbaInstance;

        // The mgbaInstance IS the emulator - no wrapper needed
        console.log('🎮 Using mGBA instance as emulator...');
        emulatorRef.current = mgbaInstance;
        
        // Set proper emulation speed after initialization
        try {
          // Reset to default timing settings using type assertion
          (mgbaInstance as any).setFPSTarget(59.7275); // GBA native frame rate
          (mgbaInstance as any).enableAudio();
        } catch (error) {
          console.warn('Could not set timing settings:', error);
        }

        // Initialize mGBA file system
        console.log('📁 Initializing mGBA file system...');
        await mgbaInstance.FSInit();
        console.log('✅ File system initialized');

        // Initialize save state manager first
        await MGBASaveStateManager.initializeDB();

        // Restore all save state files to mGBA's file system
        // This is critical for persistence across reinitializations
        await MGBASaveStateManager.restoreAllSaveStatesToMGBA(mgbaInstance, romName);
        console.log('💾 Restored save state files to mGBA file system');

        // Upload ROM to mGBA
        console.log('📂 Loading ROM into mGBA...');
        const romFileName = romName.endsWith('.gba') ? romName : `${romName}.gba`;
        const romFile = new File([romData], romFileName, { type: 'application/octet-stream' });
        
        await new Promise<void>((resolve, reject) => {
          try {
            mgbaInstance.uploadRom(romFile, () => {
              console.log('✅ ROM uploaded successfully');
              
              // Add a small delay to ensure main loop is ready
              setTimeout(() => {
                try {
                  // Load the game with the correct full path
                  console.log('▶️ Starting game...');
                  const gamePath = mgbaInstance.filePaths().gamePath;
                  const fullRomPath = `${gamePath}/${romFile.name}`;
                  console.log(`🎯 Attempting to load ROM at path: ${fullRomPath}`);
                  
                  const success = mgbaInstance.loadGame(fullRomPath);
                  console.log(`🎲 loadGame result: ${success}`);
                  
                  if (!success) {
                    reject(new Error(`Failed to start the game. loadGame returned: ${success}`));
                    return;
                  }
                  
                  console.log('✅ Game loaded successfully');
                  resolve();
                } catch (error) {
                  console.error('❌ Error in loadGame:', error);
                  reject(error);
                }
              }, 100); // Small delay to ensure main loop scheduler is ready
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
          if (restored) {
            console.log('🔄 Auto-restored most recent save state');
          }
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
          console.log('🎉 Calling onReady callback');
          onReadyCallbackRef.current(mgbaInstance);
        }
        
        console.log('✅ mGBA emulator initialization complete');
        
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

    if (isPlaying) {
      emulatorRef.current.resume();
    } else {
      emulatorRef.current.pause();
    }
  }, [isPlaying]);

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
  if (import.meta.env.DEV) {
    console.log('🔍 MGBAEmulatorCore React.memo comparison');
  }
  
  // Check if romData reference changed
  if (prevProps.romData !== nextProps.romData) {
    if (import.meta.env.DEV) {
      console.log('❌ romData reference changed - will re-render');
    }
    return false;
  }
  
  // Check if isPlaying changed
  if (prevProps.isPlaying !== nextProps.isPlaying) {
    if (import.meta.env.DEV) {
      console.log('❌ isPlaying changed - will re-render');
    }
    return false;
  }
  
  // Don't check onReady and onInGameSave callbacks since we use refs now
  
  if (import.meta.env.DEV) {
    console.log('✅ Props are identical - skipping re-render');
  }
  return true;
});
