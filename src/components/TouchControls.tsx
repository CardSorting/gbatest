import React, { useState, useCallback, useRef, useMemo, memo } from 'react';
import { Settings, Gamepad2 } from './icons';
import { MGBAEmulatorCoreRef } from './MGBAEmulatorCore';

interface TouchControlsProps {
  emulatorRef: React.RefObject<MGBAEmulatorCoreRef>;
  isVisible: boolean;
  onToggleVisibility: () => void;
}

const TouchControls: React.FC<TouchControlsProps> = memo(({ emulatorRef, isVisible, onToggleVisibility }) => {
  const [showSettings, setShowSettings] = useState(false);
  const [vibrationEnabled, setVibrationEnabled] = useState(true);
  
  const touchStateRef = useRef<{[key: string]: boolean}>({});
  const vibrationEnabledRef = useRef(true);
  const lastKeyEventRef = useRef<{key: string, time: number} | null>(null);
  const isVisibleRef = useRef(isVisible);
  const lastTouchTimeRef = useRef<number>(0);

  // Sync refs with props
  React.useEffect(() => {
    vibrationEnabledRef.current = vibrationEnabled;
    isVisibleRef.current = isVisible;
  }, [vibrationEnabled, isVisible]);

  // Touch control key mapping - moved outside component to prevent recreation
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

  const handleTouchStart = useCallback((key: string, isTouch: boolean = false) => {
    if (!emulatorRef.current || !isVisibleRef.current) return;

    const now = Date.now();
    
    // If this is a touch event, record the time to prevent mouse event doubling
    if (isTouch) {
      lastTouchTimeRef.current = now;
    } else {
      // If a touch event happened recently, ignore this mouse event
      if (now - lastTouchTimeRef.current < 300) {
        return;
      }
    }

    // Prevent rapid duplicate events with longer cooldown
    if (lastKeyEventRef.current?.key === key && now - lastKeyEventRef.current.time < 150) {
      return;
    }

    if (!touchStateRef.current[key]) {
      touchStateRef.current[key] = true;
      lastKeyEventRef.current = { key, time: now };
      
      const keyName = TOUCH_KEY_MAP[key as keyof typeof TOUCH_KEY_MAP];
      if (keyName !== undefined) {
        try {
          // Send key immediately without delay to prevent timing issues
          if (emulatorRef.current && touchStateRef.current[key]) {
            emulatorRef.current.sendKey('keyDown', keyName);
            
            // Haptic feedback
            if (vibrationEnabledRef.current && navigator.vibrate) {
              navigator.vibrate(25);
            }
          }
        } catch (error) {
          console.error(`🎮 TouchControls - Error sending keyDown ${keyName}:`, error);
          // Reset touch state on error
          touchStateRef.current[key] = false;
        }
      }
    }
  }, [emulatorRef, TOUCH_KEY_MAP]);

  const handleTouchEnd = useCallback((key: string, isTouch: boolean = false) => {
    if (!emulatorRef.current) return;

    const now = Date.now();
    
    // If this is a touch event, record the time
    if (isTouch) {
      lastTouchTimeRef.current = now;
    } else {
      // If a touch event happened recently, ignore this mouse event
      if (now - lastTouchTimeRef.current < 300) {
        return;
      }
    }

    if (touchStateRef.current[key]) {
      touchStateRef.current[key] = false;
      const keyName = TOUCH_KEY_MAP[key as keyof typeof TOUCH_KEY_MAP];
      if (keyName !== undefined) {
        try {
          // Send key immediately without delay to prevent timing issues
          if (emulatorRef.current) {
            emulatorRef.current.sendKey('keyUp', keyName);
          }
        } catch (error) {
          console.error(`🎮 TouchControls - Error sending keyUp ${keyName}:`, error);
        }
      }
    }
  }, [emulatorRef, TOUCH_KEY_MAP]);

  // Release all pressed keys when becoming invisible - FIXED: removed problematic dependencies
  React.useEffect(() => {
    if (!isVisibleRef.current) {
      // Release any currently pressed keys
      Object.keys(touchStateRef.current).forEach(key => {
        if (touchStateRef.current[key] && emulatorRef.current) {
          const keyName = TOUCH_KEY_MAP[key as keyof typeof TOUCH_KEY_MAP];
          if (keyName !== undefined) {
            try {
              emulatorRef.current.sendKey('keyUp', keyName);
            } catch (error) {
              console.error(`🎮 TouchControls - Error releasing key ${keyName} on visibility change:`, error);
            }
          }
        }
      });
      // Clear touch state
      touchStateRef.current = {};
    }
  }, [isVisible]); // Only depend on isVisible, not emulatorRef or TOUCH_KEY_MAP

  // Cleanup effect when component unmounts - FIXED: removed problematic dependencies
  React.useEffect(() => {
    return () => {
      // Release all keys on unmount
      const currentEmulator = emulatorRef.current;
      if (currentEmulator) {
        Object.keys(touchStateRef.current).forEach(key => {
          if (touchStateRef.current[key]) {
            const keyName = TOUCH_KEY_MAP[key as keyof typeof TOUCH_KEY_MAP];
            if (keyName !== undefined) {
              try {
                currentEmulator.sendKey('keyUp', keyName);
              } catch (error) {
                console.error(`🎮 TouchControls - Error releasing key ${keyName} on unmount:`, error);
              }
            }
          }
        });
      }
    };
  }, []); // Empty dependency array - only run on unmount

  if (!isVisibleRef.current) {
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
    <div className="mt-4" style={{ touchAction: 'none' }}>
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
                  onClick={() => setVibrationEnabled(!vibrationEnabled)}
                  className={`w-10 h-6 rounded-full transition-colors ${vibrationEnabled ? 'bg-green-400' : 'bg-gray-600'} relative`}
                >
                  <div className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-transform ${vibrationEnabled ? 'translate-x-5' : 'translate-x-1'}`} />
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
            onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchStart('l', true); }}
            onTouchEnd={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchEnd('l', true); }}
            onMouseDown={(e) => { e.preventDefault(); handleTouchStart('l', false); }}
            onMouseUp={(e) => { e.preventDefault(); handleTouchEnd('l', false); }}
            onMouseLeave={(e) => { e.preventDefault(); handleTouchEnd('l', false); }}
            className="px-4 py-2 bg-gray-600/80 hover:bg-gray-600/90 active:bg-gray-600/100 rounded-lg backdrop-blur-sm border border-gray-500/40 touch-manipulation text-lg px-6 py-3"
            style={{ touchAction: 'manipulation' }}
          >
            <span className="text-white font-semibold">L</span>
          </button>
          
          <button
            onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchStart('r', true); }}
            onTouchEnd={(e) => { e.preventDefault(); e.stopPropagation(); handleTouchEnd('r', true); }}
            onMouseDown={(e) => { e.preventDefault(); handleTouchStart('r', false); }}
            onMouseUp={(e) => { e.preventDefault(); handleTouchEnd('r', false); }}
            onMouseLeave={(e) => { e.preventDefault(); handleTouchEnd('r', false); }}
            className="px-4 py-2 bg-gray-600/80 hover:bg-gray-600/90 active:bg-gray-600/100 rounded-lg backdrop-blur-sm border border-gray-500/40 touch-manipulation text-lg px-6 py-3"
            style={{ touchAction: 'manipulation' }}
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
                onTouchStart={(e) => { handleTouchStart('up', true); }}
                onTouchEnd={(e) => { handleTouchEnd('up', true); }}
                onMouseDown={() => handleTouchStart('up', false)}
                onMouseUp={() => handleTouchEnd('up', false)}
                onMouseLeave={() => handleTouchEnd('up', false)}
                className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-8 bg-white/20 hover:bg-white/30 active:bg-white/40 rounded-t-lg flex items-center justify-center touch-manipulation"
                style={{ touchAction: 'manipulation' }}
              >
                <div className="w-0 h-0 border-l-[4px] border-r-[4px] border-b-[6px] border-l-transparent border-r-transparent border-b-white/90" />
              </button>
              
              {/* Down */}
              <button
                onTouchStart={(e) => { handleTouchStart('down', true); }}
                onTouchEnd={(e) => { handleTouchEnd('down', true); }}
                onMouseDown={() => handleTouchStart('down', false)}
                onMouseUp={() => handleTouchEnd('down', false)}
                onMouseLeave={() => handleTouchEnd('down', false)}
                className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-8 bg-white/20 hover:bg-white/30 active:bg-white/40 rounded-b-lg flex items-center justify-center touch-manipulation"
                style={{ touchAction: 'manipulation' }}
              >
                <div className="w-0 h-0 border-l-[4px] border-r-[4px] border-t-[6px] border-l-transparent border-r-transparent border-t-white/90" />
              </button>
              
              {/* Left */}
              <button
                onTouchStart={(e) => { handleTouchStart('left', true); }}
                onTouchEnd={(e) => { handleTouchEnd('left', true); }}
                onMouseDown={() => handleTouchStart('left', false)}
                onMouseUp={() => handleTouchEnd('left', false)}
                onMouseLeave={() => handleTouchEnd('left', false)}
                className="absolute left-0 top-1/2 -translate-y-1/2 w-8 h-8 bg-white/20 hover:bg-white/30 active:bg-white/40 rounded-l-lg flex items-center justify-center touch-manipulation"
                style={{ touchAction: 'manipulation' }}
              >
                <div className="w-0 h-0 border-t-[4px] border-b-[4px] border-r-[6px] border-t-transparent border-b-transparent border-r-white/90" />
              </button>
              
              {/* Right */}
              <button
                onTouchStart={(e) => { handleTouchStart('right', true); }}
                onTouchEnd={(e) => { handleTouchEnd('right', true); }}
                onMouseDown={() => handleTouchStart('right', false)}
                onMouseUp={() => handleTouchEnd('right', false)}
                onMouseLeave={() => handleTouchEnd('right', false)}
                className="absolute right-0 top-1/2 -translate-y-1/2 w-8 h-8 bg-white/20 hover:bg-white/30 active:bg-white/40 rounded-r-lg flex items-center justify-center touch-manipulation"
                style={{ touchAction: 'manipulation' }}
              >
                <div className="w-0 h-0 border-t-[4px] border-b-[4px] border-l-[6px] border-t-transparent border-b-transparent border-l-white/90" />
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex space-x-3 scale-125">
            {/* B Button */}
            <button
              onTouchStart={(e) => { handleTouchStart('b', true); }}
              onTouchEnd={(e) => { handleTouchEnd('b', true); }}
              onMouseDown={() => handleTouchStart('b', false)}
              onMouseUp={() => handleTouchEnd('b', false)}
              onMouseLeave={() => handleTouchEnd('b', false)}
              className="w-14 h-14 bg-red-500/40 hover:bg-red-500/50 active:bg-red-500/60 rounded-full backdrop-blur-sm border border-red-400/60 flex items-center justify-center touch-manipulation"
              style={{ touchAction: 'manipulation' }}
            >
              <span className="text-white font-bold text-base">B</span>
            </button>
            
            {/* A Button */}
            <button
              onTouchStart={(e) => { handleTouchStart('a', true); }}
              onTouchEnd={(e) => { handleTouchEnd('a', true); }}
              onMouseDown={() => handleTouchStart('a', false)}
              onMouseUp={() => handleTouchEnd('a', false)}
              onMouseLeave={() => handleTouchEnd('a', false)}
              className="w-14 h-14 bg-blue-500/40 hover:bg-blue-500/50 active:bg-blue-500/60 rounded-full backdrop-blur-sm border border-blue-400/60 flex items-center justify-center touch-manipulation"
              style={{ touchAction: 'manipulation' }}
            >
              <span className="text-white font-bold text-base">A</span>
            </button>
          </div>
        </div>

        {/* Bottom Row: Start/Select */}
        <div className="flex justify-center space-x-4">
          <button
            onTouchStart={(e) => { handleTouchStart('select', true); }}
            onTouchEnd={(e) => { handleTouchEnd('select', true); }}
            onMouseDown={() => handleTouchStart('select', false)}
            onMouseUp={() => handleTouchEnd('select', false)}
            onMouseLeave={() => handleTouchEnd('select', false)}
            className="px-3 py-2 bg-purple-500/40 hover:bg-purple-500/50 active:bg-purple-500/60 rounded-full backdrop-blur-sm border border-purple-400/60 touch-manipulation text-base px-4 py-3"
            style={{ touchAction: 'manipulation' }}
          >
            <span className="text-white font-medium">SELECT</span>
          </button>
          
          <button
            onTouchStart={(e) => { handleTouchStart('start', true); }}
            onTouchEnd={(e) => { handleTouchEnd('start', true); }}
            onMouseDown={() => handleTouchStart('start', false)}
            onMouseUp={() => handleTouchEnd('start', false)}
            onMouseLeave={() => handleTouchEnd('start', false)}
            className="px-3 py-2 bg-green-500/40 hover:bg-green-500/50 active:bg-green-500/60 rounded-full backdrop-blur-sm border border-green-400/60 touch-manipulation text-base px-4 py-3"
            style={{ touchAction: 'manipulation' }}
          >
            <span className="text-white font-medium">START</span>
          </button>
        </div>
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  // Custom memo comparison to prevent unnecessary re-renders
  // Only re-render if the ref object itself changes, not the ref.current value
  const shouldReRender = (
    prevProps.emulatorRef !== nextProps.emulatorRef ||
    prevProps.isVisible !== nextProps.isVisible ||
    prevProps.onToggleVisibility !== nextProps.onToggleVisibility
  );
  
  if (import.meta.env.DEV && shouldReRender) {
    console.log('🔄 TouchControls re-rendering due to prop changes');
  }
  
  return !shouldReRender; // Return true if props are identical (skip re-render)
});

export default TouchControls;
