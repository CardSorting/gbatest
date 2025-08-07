import React, { useState, useCallback, useRef, useMemo, memo } from 'react';
import { Settings, Gamepad2 } from './icons';

interface TouchControlsProps {
  emulator: any;
  isVisible: boolean;
  onToggleVisibility: () => void;
}

const TouchControls: React.FC<TouchControlsProps> = memo(({ emulator, isVisible, onToggleVisibility }) => {
  const [showSettings, setShowSettings] = useState(false);
  const [touchSettings, setTouchSettings] = useState({
    vibrationEnabled: true,
  });
  
  const touchStateRef = useRef<{[key: string]: boolean}>({});
  const touchSettingsRef = useRef(touchSettings);
  const lastKeyEventRef = useRef<{key: string, time: number} | null>(null);
  const renderCountRef = useRef(0);
  const componentIdRef = useRef(`TouchControls-${Math.random().toString(36).substring(2, 7)}`);

  renderCountRef.current++;
  
  if (import.meta.env.DEV) {
    console.log(`🎮 ${componentIdRef.current} - RENDER #${renderCountRef.current}`, {
      hasEmulator: !!emulator,
      isVisible,
      emulatorRef: emulator
    });
  }

  // Keep touch settings ref in sync
  React.useEffect(() => {
    touchSettingsRef.current = touchSettings;
  }, [touchSettings]);

  // Touch control key mapping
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
  } as const), []);

  const handleTouchStart = useCallback((key: string) => {
    if (!emulator || !isVisible) return;

    // Prevent rapid duplicate events
    const now = Date.now();
    if (lastKeyEventRef.current?.key === key && now - lastKeyEventRef.current.time < 50) {
      return;
    }

    if (!touchStateRef.current[key]) {
      touchStateRef.current[key] = true;
      lastKeyEventRef.current = { key, time: now };
      
      const keyName = TOUCH_KEY_MAP[key as keyof typeof TOUCH_KEY_MAP];
      if (keyName !== undefined) {
        try {
          emulator.buttonPress(keyName);
          if (import.meta.env.DEV) {
            console.log(`🎮 TouchControls - Key down: ${keyName}`);
          }
          
          // Haptic feedback
          if (touchSettingsRef.current.vibrationEnabled && navigator.vibrate) {
            navigator.vibrate(25);
          }
        } catch (error) {
          console.error(`🎮 TouchControls - Error sending keyDown ${keyName}:`, error);
          // Reset touch state on error
          touchStateRef.current[key] = false;
        }
      }
    }
  }, [TOUCH_KEY_MAP, emulator, isVisible]);

  const handleTouchEnd = useCallback((key: string) => {
    if (!emulator) return;

    if (touchStateRef.current[key]) {
      touchStateRef.current[key] = false;
      const keyName = TOUCH_KEY_MAP[key as keyof typeof TOUCH_KEY_MAP];
      if (keyName !== undefined) {
        try {
          emulator.buttonUnpress(keyName);
          if (import.meta.env.DEV) {
            console.log(`🎮 TouchControls - Key up: ${keyName}`);
          }
        } catch (error) {
          console.error(`🎮 TouchControls - Error sending keyUp ${keyName}:`, error);
        }
      }
    }
  }, [TOUCH_KEY_MAP, emulator]);

  // Release all pressed keys when becoming invisible or emulator changes
  React.useEffect(() => {
    if (!isVisible || !emulator) {
      // Release any currently pressed keys
      Object.keys(touchStateRef.current).forEach(key => {
        if (touchStateRef.current[key] && emulator) {
          const keyName = TOUCH_KEY_MAP[key as keyof typeof TOUCH_KEY_MAP];
          if (keyName !== undefined) {
            emulator.buttonUnpress(keyName);
            if (import.meta.env.DEV) {
              console.log(`🎮 TouchControls - Released stuck key: ${keyName}`);
            }
          }
        }
      });
      // Clear touch state
      touchStateRef.current = {};
    }
  }, [isVisible, emulator, TOUCH_KEY_MAP]);

  // Cleanup effect when component unmounts
  React.useEffect(() => {
    return () => {
      // Release all keys on unmount
      if (emulator) {
        Object.keys(touchStateRef.current).forEach(key => {
          if (touchStateRef.current[key]) {
            const keyName = TOUCH_KEY_MAP[key as keyof typeof TOUCH_KEY_MAP];
            if (keyName !== undefined) {
              emulator.buttonUnpress(keyName);
              if (import.meta.env.DEV) {
                console.log(`🎮 TouchControls - Cleanup released key: ${keyName}`);
              }
            }
          }
        });
      }
    };
  }, [emulator, TOUCH_KEY_MAP]);

  if (!isVisible) {
    return (
      <div className="mt-4 flex justify-end">
        <button
          onClick={onToggleVisibility}
          className="p-2 bg-black/50 hover:bg-black/70 rounded-lg transition-colors"
          title="Show Controls"
        >
          <Gamepad2 className="w-5 h-5 text-white" />
        </button>
      </div>
    );
  }

  return (
    <div className="mt-4">
      {/* Settings and Toggle Controls */}
      <div className="flex justify-end space-x-2 mb-4">
        <button
          onClick={() => setShowSettings(!showSettings)}
          className="p-2 bg-black/50 hover:bg-black/70 rounded-lg transition-colors"
          title="Touch Control Settings"
        >
          <Settings className="w-5 h-5 text-white" />
        </button>
        <button
          onClick={onToggleVisibility}
          className="p-2 bg-black/50 hover:bg-black/70 rounded-lg transition-colors"
          title="Hide Controls"
        >
          <Gamepad2 className="w-5 h-5 text-white" />
        </button>
      </div>

      {/* Settings Panel */}
      {showSettings && (
        <div className="mb-4 bg-black/90 backdrop-blur-sm rounded-xl p-4">
          <div className="space-y-4">
            <h3 className="text-white font-semibold text-sm mb-3">Touch Controls Settings</h3>
            
            <div className="space-y-3">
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

      {/* Touch Controls */}
      <div className="space-y-4">
        {/* Top Row: Shoulder Buttons */}
        <div className="flex justify-between px-4">
          <button
            onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchStart('l'); }}
            onTouchEnd={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchEnd('l'); }}
            onMouseDown={() => handleTouchStart('l')}
            onMouseUp={() => handleTouchEnd('l')}
            onMouseLeave={() => handleTouchEnd('l')}
            className="px-4 py-2 bg-gray-600/80 hover:bg-gray-600/90 active:bg-gray-600/100 rounded-lg backdrop-blur-sm border border-gray-500/40 touch-manipulation text-lg px-6 py-3"
          >
            <span className="text-white font-semibold">L</span>
          </button>
          
          <button
            onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchStart('r'); }}
            onTouchEnd={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchEnd('r'); }}
            onMouseDown={() => handleTouchStart('r')}
            onMouseUp={() => handleTouchEnd('r')}
            onMouseLeave={() => handleTouchEnd('r')}
            className="px-4 py-2 bg-gray-600/80 hover:bg-gray-600/90 active:bg-gray-600/100 rounded-lg backdrop-blur-sm border border-gray-500/40 touch-manipulation text-lg px-6 py-3"
          >
            <span className="text-white font-semibold">R</span>
          </button>
        </div>

        {/* Main Controls Row */}
        <div className="flex justify-between items-center px-4">
          {/* D-Pad */}
          <div className="scale-125">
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
          <div className="flex space-x-3 scale-125">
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
            className="px-3 py-2 bg-purple-500/40 hover:bg-purple-500/50 active:bg-purple-500/60 rounded-full backdrop-blur-sm border border-purple-400/60 touch-manipulation text-base px-4 py-3"
          >
            <span className="text-white font-medium">SELECT</span>
          </button>
          
          <button
            onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchStart('start'); }}
            onTouchEnd={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchEnd('start'); }}
            onMouseDown={() => handleTouchStart('start')}
            onMouseUp={() => handleTouchEnd('start')}
            onMouseLeave={() => handleTouchEnd('start')}
            className="px-3 py-2 bg-green-500/40 hover:bg-green-500/50 active:bg-green-500/60 rounded-full backdrop-blur-sm border border-green-400/60 touch-manipulation text-base px-4 py-3"
          >
            <span className="text-white font-medium">START</span>
          </button>
        </div>
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  // Custom memo comparison to prevent unnecessary re-renders
  return (
    prevProps.emulator === nextProps.emulator &&
    prevProps.isVisible === nextProps.isVisible &&
    prevProps.onToggleVisibility === nextProps.onToggleVisibility
  );
});

export default TouchControls;
