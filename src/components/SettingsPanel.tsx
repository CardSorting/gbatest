import React, { useState, useEffect } from 'react';
import { X, Monitor, Gamepad2, Volume2, Maximize, Minimize } from './icons';

interface SettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  emulatorRef: any;
}

const SettingsPanel: React.FC<SettingsPanelProps> = ({ isOpen, onClose, emulatorRef }) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoSettings, setVideoSettings] = useState({
    smoothing: false,
    fullscreen: false,
    aspectRatio: 'original'
  });

  const [audioSettings, setAudioSettings] = useState({
    masterVolume: 1.0,
    enableAudio: true,
    sampleRate: 44100
  });

  const [inputSettings, setInputSettings] = useState({
    sensitivity: 1.0,
    deadzone: 0.1
  });

  // Listen for fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => {
        setIsFullscreen(true);
      }).catch(err => {
        console.error('Error attempting to enable fullscreen:', err);
      });
    } else {
      document.exitFullscreen().then(() => {
        setIsFullscreen(false);
      }).catch(err => {
        console.error('Error attempting to exit fullscreen:', err);
      });
    }
  };

  const handleVideoSettingChange = (setting: string, value: any) => {
    setVideoSettings(prev => ({ ...prev, [setting]: value }));
    
    if (emulatorRef) {
      switch (setting) {
        case 'smoothing':
          // Apply smoothing filter
          if (emulatorRef.video) {
            emulatorRef.video.setFilter(value ? 'smooth' : 'nearest');
          }
          break;
        case 'aspectRatio':
          // Handle aspect ratio changes
          break;
      }
    }
  };

  const handleAudioSettingChange = (setting: string, value: any) => {
    setAudioSettings(prev => ({ ...prev, [setting]: value }));
    
    if (emulatorRef && emulatorRef.audio) {
      switch (setting) {
        case 'masterVolume':
          emulatorRef.audio.masterVolume = value;
          break;
        case 'enableAudio':
          if (value) {
            emulatorRef.audio.resume();
          } else {
            emulatorRef.audio.pause();
          }
          break;
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-gray-900 rounded-2xl border border-white/10 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-white/10">
          <h2 className="text-xl font-bold text-white">Emulator Settings</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-white" />
          </button>
        </div>

        <div className="p-6 space-y-8">
          {/* Video Settings */}
          <div>
            <div className="flex items-center space-x-2 mb-4">
              <Monitor className="w-5 h-5 text-blue-400" />
              <h3 className="text-lg font-semibold text-white">Video</h3>
            </div>
            
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-white">Image Smoothing</label>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={videoSettings.smoothing}
                    onChange={(e) => handleVideoSettingChange('smoothing', e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-500"></div>
                </label>
              </div>

              <div className="flex items-center justify-between">
                <label className="text-white">Fullscreen</label>
                <button
                  onClick={toggleFullscreen}
                  className="p-2 bg-orange-500/20 hover:bg-orange-500/30 rounded-lg transition-colors border border-orange-500/30"
                  title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                >
                  {isFullscreen ? (
                    <Minimize className="w-4 h-4 text-orange-400" />
                  ) : (
                    <Maximize className="w-4 h-4 text-orange-400" />
                  )}
                </button>
              </div>

              <div>
                <label className="text-white block mb-2">Aspect Ratio</label>
                <select
                  value={videoSettings.aspectRatio}
                  onChange={(e) => handleVideoSettingChange('aspectRatio', e.target.value)}
                  className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white"
                >
                  <option value="original">Original (3:2)</option>
                  <option value="stretch">Stretch to Fit</option>
                  <option value="4:3">4:3</option>
                  <option value="16:9">16:9</option>
                </select>
              </div>
            </div>
          </div>

          {/* Audio Settings */}
          <div>
            <div className="flex items-center space-x-2 mb-4">
              <Volume2 className="w-5 h-5 text-green-400" />
              <h3 className="text-lg font-semibold text-white">Audio</h3>
            </div>
            
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-white">Enable Audio</label>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={audioSettings.enableAudio}
                    onChange={(e) => handleAudioSettingChange('enableAudio', e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-500"></div>
                </label>
              </div>

              <div>
                <label className="text-white block mb-2">Master Volume</label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={audioSettings.masterVolume}
                  onChange={(e) => handleAudioSettingChange('masterVolume', parseFloat(e.target.value))}
                  className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
                />
                <div className="flex justify-between text-sm text-gray-400 mt-1">
                  <span>0%</span>
                  <span>{Math.round(audioSettings.masterVolume * 100)}%</span>
                  <span>100%</span>
                </div>
              </div>

              <div>
                <label className="text-white block mb-2">Sample Rate</label>
                <select
                  value={audioSettings.sampleRate}
                  onChange={(e) => handleAudioSettingChange('sampleRate', parseInt(e.target.value))}
                  className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white"
                >
                  <option value={22050}>22.05 kHz</option>
                  <option value={44100}>44.1 kHz</option>
                  <option value={48000}>48 kHz</option>
                </select>
              </div>
            </div>
          </div>

          {/* Input Settings */}
          <div>
            <div className="flex items-center space-x-2 mb-4">
              <Gamepad2 className="w-5 h-5 text-purple-400" />
              <h3 className="text-lg font-semibold text-white">Controls</h3>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="text-white block mb-2">Input Sensitivity</label>
                <input
                  type="range"
                  min="0.1"
                  max="2"
                  step="0.1"
                  value={inputSettings.sensitivity}
                  onChange={(e) => setInputSettings(prev => ({ ...prev, sensitivity: parseFloat(e.target.value) }))}
                  className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
                />
                <div className="flex justify-between text-sm text-gray-400 mt-1">
                  <span>Low</span>
                  <span>{inputSettings.sensitivity}x</span>
                  <span>High</span>
                </div>
              </div>

              <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
                <h4 className="text-blue-400 font-medium mb-2">Keyboard Controls</h4>
                <div className="grid grid-cols-2 gap-2 text-sm text-white/70">
                  <div>Arrow Keys: D-Pad</div>
                  <div>Z: A Button</div>
                  <div>X: B Button</div>
                  <div>A: L Shoulder</div>
                  <div>S: R Shoulder</div>
                  <div>Enter: Start</div>
                  <div>Shift: Select</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-white/10 flex justify-end space-x-2">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsPanel;