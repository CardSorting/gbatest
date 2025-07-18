import React, { useState, useCallback, useRef, useMemo } from 'react';
import { Settings, Gamepad2 } from './icons';

interface TouchControlsIsolatedProps {
  onSendKey: (action: 'keyDown' | 'keyUp', keyName: string) => void;
  isVisible: boolean;
  onToggleVisibility: () => void;
}

const TouchControlsIsolated: React.FC<TouchControlsIsolatedProps> = ({ 
  onSendKey, 
  isVisible, 
  onToggleVisibility 
}) => {
  const [showSettings, setShowSettings] = useState(false);
  const [touchSettings, setTouchSettings] = useState({
    opacity: 0.7,
    size: 'medium',
    vibrationEnabled: true,
    showControls: true,
    showSettings: false
  });
  
  const touchStateRef = useRef<{[key: string]: boolean}>({});
  const touchSettingsRef = useRef(touchSettings);
  
  // COMPREHENSIVE DEBUG LOGGING
  const renderCountRef = useRef(0);
  const componentIdRef = useRef(`TouchControlsIsolated-${Math.random().toString(36).substr(2, 9)}`);
  renderCountRef.current++;
  
  console.group(`📱 ${componentIdRef.current} - RENDER #${renderCountRef.current}`);
  console.log('Props:', { 
    isVisible,
    hasOnSendKey: !!onSendKey,
    hasOnToggleVisibility: !!onToggleVisibility,
    onSendKeyRef: onSendKey?.toString().slice(0, 50) + '...',
    onToggleVisibilityRef: onToggleVisibility?.toString().slice(0, 50) + '...'
  });
  console.log('State:', { 
    showSettings,
    touchSettings,
    touchStateKeys: Object.keys(touchStateRef.current)
  });
  
  // Track prop changes
  const prevPropsRef = useRef<TouchControlsIsolatedProps | null>(null);
  if (prevPropsRef.current) {
    if (prevPropsRef.current.isVisible !== isVisible) {
      console.warn('🔄 TouchControlsIsolated: isVisible changed', { 
        prev: prevPropsRef.current.isVisible, 
        current: isVisible 
      });
    }
    if (prevPropsRef.current.onSendKey !== onSendKey) {
      console.warn('🔄 TouchControlsIsolated: onSendKey REFERENCE changed!');
    }
    if (prevPropsRef.current.onToggleVisibility !== onToggleVisibility) {
      console.warn('🔄 TouchControlsIsolated: onToggleVisibility REFERENCE changed!');
    }
  }
  prevPropsRef.current = { onSendKey, isVisible, onToggleVisibility };
  
  // Track state changes
  const prevStateRef = useRef({ showSettings, touchSettings });
  if (prevStateRef.current.showSettings !== showSettings) {
    console.warn('🔄 TouchControlsIsolated: showSettings changed', { 
      prev: prevStateRef.current.showSettings, 
      current: showSettings 
    });
  }
  if (prevStateRef.current.touchSettings !== touchSettings) {
    console.warn('🔄 TouchControlsIsolated: touchSettings changed', { 
      prev: prevStateRef.current.touchSettings, 
      current: touchSettings 
    });
  }
  prevStateRef.current = { showSettings, touchSettings };
  
  console.groupEnd();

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
    console.log(`👆 ${componentIdRef.current} - handleTouchStart:`, { key, isVisible });
    if (!isVisible) return;

    if (!touchStateRef.current[key]) {
      touchStateRef.current[key] = true;
      const keyName = TOUCH_KEY_MAP[key as keyof typeof TOUCH_KEY_MAP];
      if (keyName !== undefined) {
        console.log(`🎮 Sending keyDown:`, { key, keyName });
        onSendKey('keyDown', keyName);
        
        // Haptic feedback
        if (touchSettingsRef.current.vibrationEnabled && navigator.vibrate) {
          navigator.vibrate(25);
        }
      }
    }
  }, [TOUCH_KEY_MAP, onSendKey, isVisible]);

  const handleTouchEnd = useCallback((key: string) => {
    console.log(`👆 ${componentIdRef.current} - handleTouchEnd:`, { key });
    if (touchStateRef.current[key]) {
      touchStateRef.current[key] = false;
      const keyName = TOUCH_KEY_MAP[key as keyof typeof TOUCH_KEY_MAP];
      if (keyName !== undefined) {
        console.log(`🎮 Sending keyUp:`, { key, keyName });
        onSendKey('keyUp', keyName);
      }
    }
  }, [TOUCH_KEY_MAP, onSendKey]);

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

      {/* Touch Controls */}
      <div 
        className="space-y-4 select-none" 
        style={{ 
          opacity: touchSettings.opacity,
          touchAction: 'none',
          userSelect: 'none'
        }}
      >
        {/* Top Row: Shoulder Buttons */}
        <div className="flex justify-between px-4">
          <button
            onTouchStart={() => handleTouchStart('l')}
            onTouchEnd={() => handleTouchEnd('l')}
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
            onTouchStart={() => handleTouchStart('r')}
            onTouchEnd={() => handleTouchEnd('r')}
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
                onTouchStart={() => handleTouchStart('up')}
                onTouchEnd={() => handleTouchEnd('up')}
                onMouseDown={() => handleTouchStart('up')}
                onMouseUp={() => handleTouchEnd('up')}
                onMouseLeave={() => handleTouchEnd('up')}
                className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-8 bg-white/20 hover:bg-white/30 active:bg-white/40 rounded-t-lg flex items-center justify-center touch-manipulation"
              >
                <div className="w-0 h-0 border-l-[4px] border-r-[4px] border-b-[6px] border-l-transparent border-r-transparent border-b-white/90" />
              </button>
              
              {/* Down */}
              <button
                onTouchStart={() => handleTouchStart('down')}
                onTouchEnd={() => handleTouchEnd('down')}
                onMouseDown={() => handleTouchStart('down')}
                onMouseUp={() => handleTouchEnd('down')}
                onMouseLeave={() => handleTouchEnd('down')}
                className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-8 bg-white/20 hover:bg-white/30 active:bg-white/40 rounded-b-lg flex items-center justify-center touch-manipulation"
              >
                <div className="w-0 h-0 border-l-[4px] border-r-[4px] border-t-[6px] border-l-transparent border-r-transparent border-t-white/90" />
              </button>
              
              {/* Left */}
              <button
                onTouchStart={() => handleTouchStart('left')}
                onTouchEnd={() => handleTouchEnd('left')}
                onMouseDown={() => handleTouchStart('left')}
                onMouseUp={() => handleTouchEnd('left')}
                onMouseLeave={() => handleTouchEnd('left')}
                className="absolute left-0 top-1/2 -translate-y-1/2 w-8 h-8 bg-white/20 hover:bg-white/30 active:bg-white/40 rounded-l-lg flex items-center justify-center touch-manipulation"
              >
                <div className="w-0 h-0 border-t-[4px] border-b-[4px] border-r-[6px] border-t-transparent border-b-transparent border-r-white/90" />
              </button>
              
              {/* Right */}
              <button
                onTouchStart={() => handleTouchStart('right')}
                onTouchEnd={() => handleTouchEnd('right')}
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
              onTouchStart={() => handleTouchStart('b')}
              onTouchEnd={() => handleTouchEnd('b')}
              onMouseDown={() => handleTouchStart('b')}
              onMouseUp={() => handleTouchEnd('b')}
              onMouseLeave={() => handleTouchEnd('b')}
              className="w-14 h-14 bg-red-500/40 hover:bg-red-500/50 active:bg-red-500/60 rounded-full backdrop-blur-sm border border-red-400/60 flex items-center justify-center touch-manipulation"
            >
              <span className="text-white font-bold text-base">B</span>
            </button>
            
            {/* A Button */}
            <button
              onTouchStart={() => handleTouchStart('a')}
              onTouchEnd={() => handleTouchEnd('a')}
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
            onTouchStart={() => handleTouchStart('select')}
            onTouchEnd={() => handleTouchEnd('select')}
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
            onTouchStart={() => handleTouchStart('start')}
            onTouchEnd={() => handleTouchEnd('start')}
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
    </div>
  );
};

export default React.memo(TouchControlsIsolated, (prevProps, nextProps) => {
  console.group('🔍 TouchControlsIsolated React.memo comparison');
  console.log('Comparing props:', {
    prevIsVisible: prevProps.isVisible,
    nextIsVisible: nextProps.isVisible,
    prevOnSendKey: prevProps.onSendKey?.toString().slice(0, 50) + '...',
    nextOnSendKey: nextProps.onSendKey?.toString().slice(0, 50) + '...',
    prevOnToggleVisibility: prevProps.onToggleVisibility?.toString().slice(0, 50) + '...',
    nextOnToggleVisibility: nextProps.onToggleVisibility?.toString().slice(0, 50) + '...'
  });
  
  // Check if isVisible changed
  if (prevProps.isVisible !== nextProps.isVisible) {
    console.warn('❌ isVisible changed - will re-render');
    console.groupEnd();
    return false;
  }
  
  // Check if onSendKey callback changed
  if (prevProps.onSendKey !== nextProps.onSendKey) {
    console.warn('❌ onSendKey callback reference changed - will re-render');
    console.groupEnd();
    return false;
  }
  
  // Check if onToggleVisibility callback changed
  if (prevProps.onToggleVisibility !== nextProps.onToggleVisibility) {
    console.warn('❌ onToggleVisibility callback reference changed - will re-render');
    console.groupEnd();
    return false;
  }
  
  console.log('✅ Props are identical - skipping re-render');
  console.groupEnd();
  return true;
});