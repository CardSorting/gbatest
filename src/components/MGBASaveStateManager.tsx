import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Save, Download, Upload, Trash2, Clock, Edit2, Check, AlertCircle } from './icons';
import { saveAs } from 'file-saver';
import { MGBASaveStateManager, MGBASaveState } from '../utils/mgbaSaveStates';

interface MGBASaveStateManagerProps {
  isOpen: boolean;
  onClose: () => void;
  emulatorRef: any;
  romName: string;
}

const MGBASaveStateManagerComponent: React.FC<MGBASaveStateManagerProps> = ({ 
  isOpen, 
  onClose, 
  emulatorRef, 
  romName 
}) => {
  const [saveStates, setSaveStates] = useState<MGBASaveState[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [storageStats, setStorageStats] = useState<any>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const gridRef = useRef<HTMLDivElement>(null);
  const stateRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (isOpen) {
      loadSaveStates();
      setFocusedIndex(-1);
    }
  }, [romName, isOpen]);

  useEffect(() => {
    stateRefs.current = stateRefs.current.slice(0, saveStates.length);
  }, [saveStates.length]);

  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  const showNotification = useCallback((type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
  }, []);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (editingId) return;

    const gridCols = window.innerWidth >= 1024 ? 3 : window.innerWidth >= 768 ? 2 : 1;
    
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setFocusedIndex(prev => {
          const newIndex = Math.min(prev + gridCols, saveStates.length - 1);
          stateRefs.current[newIndex]?.focus();
          return newIndex;
        });
        break;
      case 'ArrowUp':
        e.preventDefault();
        setFocusedIndex(prev => {
          const newIndex = Math.max(prev - gridCols, 0);
          stateRefs.current[newIndex]?.focus();
          return newIndex;
        });
        break;
      case 'ArrowRight':
        e.preventDefault();
        setFocusedIndex(prev => {
          const newIndex = Math.min(prev + 1, saveStates.length - 1);
          stateRefs.current[newIndex]?.focus();
          return newIndex;
        });
        break;
      case 'ArrowLeft':
        e.preventDefault();
        setFocusedIndex(prev => {
          const newIndex = Math.max(prev - 1, 0);
          stateRefs.current[newIndex]?.focus();
          return newIndex;
        });
        break;
      case 'Enter':
        e.preventDefault();
        if (focusedIndex >= 0 && focusedIndex < saveStates.length) {
          loadSaveState(saveStates[focusedIndex]);
        }
        break;
      case 'Delete':
        e.preventDefault();
        if (focusedIndex >= 0 && focusedIndex < saveStates.length) {
          deleteSaveState(saveStates[focusedIndex].slot);
        }
        break;
      case 'Escape':
        e.preventDefault();
        onClose();
        break;
    }
  }, [editingId, focusedIndex, saveStates, onClose]);

  const loadSaveStates = async () => {
    try {
      const states = await MGBASaveStateManager.loadSaveStates(romName);
      setSaveStates(states);
      const stats = await MGBASaveStateManager.getStorageStats(romName);
      setStorageStats(stats);
    } catch (error) {
      console.error('Failed to load save states:', error);
      showNotification('error', 'Failed to load save states');
    }
  };

  const createSaveState = async () => {
    if (!emulatorRef || isCreating) return;

    setIsCreating(true);
    try {
      // Find the first available slot (0-9)
      const usedSlots = saveStates.map(s => s.slot);
      let availableSlot = -1;
      for (let i = 0; i < 10; i++) {
        if (!usedSlots.includes(i)) {
          availableSlot = i;
          break;
        }
      }

      if (availableSlot === -1) {
        showNotification('error', 'All save slots are full. Delete a save state first.');
        return;
      }

      let screenshot: string | undefined;
      try {
        if (emulatorRef.emulator && emulatorRef.emulator.screenshot) {
          // mGBA has built-in screenshot capability
          emulatorRef.emulator.screenshot(`temp_screenshot_${Date.now()}`);
          // For now, we'll skip the screenshot - mGBA handles this differently
        }
      } catch (error) {
        console.warn('Failed to capture screenshot:', error);
      }

      const newState = await MGBASaveStateManager.createSaveState(
        emulatorRef.emulator,
        romName,
        availableSlot,
        screenshot,
        `Save State ${availableSlot + 1}`
      );

      setSaveStates(prev => [...prev, newState]);
      const stats = await MGBASaveStateManager.getStorageStats(romName);
      setStorageStats(stats);
      showNotification('success', `Created save state in slot ${availableSlot + 1}`);
    } catch (error) {
      console.error('Failed to create save state:', error);
      showNotification('error', 'Failed to create save state');
    } finally {
      setIsCreating(false);
    }
  };

  const loadSaveState = async (state: MGBASaveState) => {
    if (!emulatorRef || isLoading) return;

    setIsLoading(true);
    try {
      console.log(`🎮 Loading save state: ${state.name} (slot ${state.slot})`);
      
      await MGBASaveStateManager.loadSaveState(emulatorRef.emulator, state);
      showNotification('success', `Loaded: ${state.name}`);
      onClose();
    } catch (error) {
      console.error('Failed to load save state:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      showNotification('error', `Failed to load save state: ${errorMessage}`);
    } finally {
      setIsLoading(false);
    }
  };

  const deleteSaveState = async (slot: number) => {
    const state = saveStates.find(s => s.slot === slot);
    if (!state) return;

    if (window.confirm(`Are you sure you want to delete "${state.name}"?`)) {
      try {
        await MGBASaveStateManager.deleteSaveState(romName, slot);
        const updatedStates = saveStates.filter(s => s.slot !== slot);
        setSaveStates(updatedStates);
        const stats = await MGBASaveStateManager.getStorageStats(romName);
        setStorageStats(stats);
        showNotification('success', `Deleted save state: ${state.name}`);
        
        if (focusedIndex >= saveStates.length - 1) {
          setFocusedIndex(Math.max(0, saveStates.length - 2));
        }
      } catch (error) {
        console.error('Failed to delete save state:', error);
        showNotification('error', 'Failed to delete save state');
      }
    }
  };

  const startEditing = (state: MGBASaveState) => {
    setEditingId(state.id);
    setEditingName(state.name);
  };

  const saveEdit = () => {
    if (editingId && editingName.trim()) {
      const updatedStates = saveStates.map(s => 
        s.id === editingId ? { ...s, name: editingName.trim() } : s
      );
      
      setSaveStates(updatedStates);
      showNotification('success', `Renamed to "${editingName.trim()}"`);
      setEditingId(null);
      setEditingName('');
    }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingName('');
  };

  const exportSaveState = async (state: MGBASaveState) => {
    try {
      const blob = new Blob([state.data], {
        type: 'application/octet-stream'
      });
      
      saveAs(blob, `${romName}_save_state_slot_${state.slot}.ss${state.slot}`);
      showNotification('success', `Exported: ${state.name}`);
    } catch (error) {
      console.error('Failed to export save state:', error);
      showNotification('error', 'Failed to export save state');
    }
  };

  const exportAllSaveStates = async () => {
    try {
      const blob = await MGBASaveStateManager.exportSaveStates(romName);
      saveAs(blob, `${romName}_mgba_save_states.json`);
      showNotification('success', `Exported all ${saveStates.length} save states`);
    } catch (error) {
      console.error('Failed to export save states:', error);
      showNotification('error', 'Failed to export save states');
    }
  };

  const importSaveStates = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,.ss0,.ss1,.ss2,.ss3,.ss4,.ss5,.ss6,.ss7,.ss8,.ss9';
    input.multiple = true;
    input.onchange = async (e) => {
      const files = (e.target as HTMLInputElement).files;
      if (!files) return;

      let importedCount = 0;
      for (const file of Array.from(files)) {
        try {
          if (file.name.endsWith('.json')) {
            const count = await MGBASaveStateManager.importSaveStates(file, romName);
            importedCount += count;
          }
          // TODO: Handle individual .ss files
        } catch (error) {
          console.error('Failed to import file:', file.name, error);
        }
      }

      if (importedCount > 0) {
        loadSaveStates();
        showNotification('success', `Imported ${importedCount} save state${importedCount !== 1 ? 's' : ''}`);
      } else {
        showNotification('error', 'No save states were imported');
      }
    };
    input.click();
  };

  const clearAllSaveStates = async () => {
    if (window.confirm(`Are you sure you want to delete all ${saveStates.length} save states for ${romName}?`)) {
      try {
        await MGBASaveStateManager.clearSaveStates(romName);
        setSaveStates([]);
        const stats = await MGBASaveStateManager.getStorageStats(romName);
        setStorageStats(stats);
        showNotification('success', `Cleared all save states for ${romName}`);
        setFocusedIndex(-1);
      } catch (error) {
        console.error('Failed to clear save states:', error);
        showNotification('error', 'Failed to clear save states');
      }
    }
  };

  const formatTimestamp = (timestamp: Date) => {
    return timestamp.toLocaleString();
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-state-title"
      onKeyDown={handleKeyDown}
    >
      <div className="bg-gray-900 rounded-2xl border border-white/10 max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        {/* Notification */}
        {notification && (
          <div className={`fixed top-4 right-4 z-60 p-4 rounded-lg flex items-center space-x-2 animate-fade-in ${
            notification.type === 'success' 
              ? 'bg-green-600 text-white' 
              : 'bg-red-600 text-white'
          }`}>
            {notification.type === 'success' ? (
              <Check className="w-5 h-5" />
            ) : (
              <AlertCircle className="w-5 h-5" />
            )}
            <span>{notification.message}</span>
          </div>
        )}
        
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-white/10">
          <div>
            <h2 id="save-state-title" className="text-xl font-bold text-white">mGBA Save States - {romName}</h2>
            {storageStats && (
              <p className="text-sm text-white/60 mt-1">
                {storageStats.count} save state{storageStats.count !== 1 ? 's' : ''} • 
                {formatFileSize(storageStats.totalSize)} total • 
                <span className="text-green-400">Persistent across sessions</span>
              </p>
            )}
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={exportAllSaveStates}
              className="p-2 hover:bg-white/10 rounded-lg transition-colors"
              title="Export All Save States"
              aria-label="Export all save states"
              disabled={saveStates.length === 0}
            >
              <Download className="w-5 h-5 text-white" />
            </button>
            <button
              onClick={importSaveStates}
              className="p-2 hover:bg-white/10 rounded-lg transition-colors"
              title="Import Save States"
              aria-label="Import save states from file"
            >
              <Upload className="w-5 h-5 text-white" />
            </button>
            <button
              onClick={createSaveState}
              className="flex items-center space-x-2 bg-green-500 hover:bg-green-600 disabled:bg-green-500/50 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg transition-colors"
              disabled={!emulatorRef || isCreating || saveStates.length >= 10}
              aria-label="Create new save state"
            >
              <Save className="w-4 h-4" />
              <span>{isCreating ? 'Creating...' : 'Create Save'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-white/10 rounded-lg transition-colors"
              aria-label="Close save state manager"
            >
              <X className="w-5 h-5 text-white" />
            </button>
          </div>
        </div>

        <div className="p-6">
          {/* mGBA features notice */}
          <div className="mb-4 p-3 bg-green-500/10 border border-green-500/20 rounded-lg">
            <p className="text-green-200 text-sm">
              <strong>✓ mGBA Save States:</strong> Full native save state support with automatic persistence across browser sessions.
            </p>
          </div>
          
          {/* Keyboard shortcuts help */}
          <div className="mb-4 p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
            <p className="text-blue-200 text-sm">
              <strong>Keyboard shortcuts:</strong> Arrow keys to navigate • Enter to load • Delete to remove • Escape to close
            </p>
          </div>

          {saveStates.length === 0 ? (
            <div className="text-center py-12">
              <Save className="w-12 h-12 text-white/30 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-white mb-2">No Save States</h3>
              <p className="text-white/60 mb-4">
                Create your first save state to preserve your game progress permanently.
              </p>
              <button
                onClick={createSaveState}
                className="bg-green-500 hover:bg-green-600 disabled:bg-green-500/50 disabled:cursor-not-allowed text-white px-6 py-2 rounded-lg transition-colors"
                disabled={!emulatorRef || isCreating}
                aria-label="Create your first save state"
              >
                {isCreating ? 'Creating...' : 'Create Save State'}
              </button>
            </div>
          ) : (
            <div 
              ref={gridRef}
              className="grid md:grid-cols-2 lg:grid-cols-3 gap-4"
              role="grid"
              aria-label="Save states grid"
            >
              {saveStates.map((state, index) => (
                <div
                  key={state.id}
                  ref={el => stateRefs.current[index] = el}
                  className={`bg-white/5 rounded-lg border transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-400 ${
                    selectedSlot === state.slot
                      ? 'border-green-400 bg-green-400/10'
                      : 'border-white/10 hover:border-white/20'
                  } ${focusedIndex === index ? 'ring-2 ring-offset-2 ring-offset-gray-900 ring-blue-500' : ''}`}
                  tabIndex={0}
                  role="gridcell"
                  aria-label={`Save state ${state.name}, slot ${state.slot}, created at ${formatTimestamp(state.timestamp)}`}
                  onClick={() => !editingId && loadSaveState(state)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !editingId) loadSaveState(state);
                    if (e.key === 'Delete' && !editingId) deleteSaveState(state.slot);
                    if (e.key === 'F2' && !editingId) startEditing(state);
                  }}
                >
                  <div className="relative">
                    {state.screenshot ? (
                      <img src={state.screenshot} alt={state.name} className="w-full h-40 object-cover rounded-t-lg" />
                    ) : (
                      <div className="w-full h-40 bg-gray-800 flex items-center justify-center rounded-t-lg">
                        <div className="text-center">
                          <Save className="w-12 h-12 text-white/20 mx-auto mb-2" />
                          <div className="text-2xl font-bold text-white/40">Slot {state.slot}</div>
                        </div>
                      </div>
                    )}
                    <div className="absolute top-2 right-2 flex space-x-1">
                      <button
                        onClick={(e) => { e.stopPropagation(); startEditing(state); }}
                        className="p-1.5 bg-black/50 hover:bg-blue-600 rounded-md transition-colors"
                        title="Rename"
                      >
                        <Edit2 className="w-4 h-4 text-white" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); exportSaveState(state); }}
                        className="p-1.5 bg-black/50 hover:bg-green-600 rounded-md transition-colors"
                        title="Export"
                      >
                        <Download className="w-4 h-4 text-white" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); deleteSaveState(state.slot); }}
                        className="p-1.5 bg-black/50 hover:bg-red-600 rounded-md transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4 text-white" />
                      </button>
                    </div>
                    <div className="absolute top-2 left-2 bg-black/50 rounded px-2 py-1">
                      <span className="text-xs text-white font-mono">Slot {state.slot}</span>
                    </div>
                  </div>
                  <div className="p-4">
                    {editingId === state.id ? (
                      <div className="flex items-center space-x-2">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveEdit();
                            if (e.key === 'Escape') cancelEdit();
                          }}
                          className="bg-white/10 text-white px-2 py-1 rounded-md w-full focus:outline-none focus:ring-2 focus:ring-blue-500"
                          autoFocus
                        />
                        <button onClick={saveEdit} className="p-1.5 bg-green-500 hover:bg-green-600 rounded-md">
                          <Check className="w-4 h-4 text-white" />
                        </button>
                        <button onClick={cancelEdit} className="p-1.5 bg-red-500 hover:bg-red-600 rounded-md">
                          <X className="w-4 h-4 text-white" />
                        </button>
                      </div>
                    ) : (
                      <h4 className="text-md font-semibold text-white truncate">{state.name}</h4>
                    )}
                    <div className="flex items-center text-xs text-white/60 mt-1">
                      <Clock className="w-3 h-3 mr-1.5" />
                      <span>{formatTimestamp(state.timestamp)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        
        {/* Footer with bulk actions */}
        {saveStates.length > 0 && (
          <div className="p-6 border-t border-white/10 flex justify-end">
            <button
              onClick={clearAllSaveStates}
              className="flex items-center space-x-2 text-sm text-red-400 hover:text-red-300 hover:bg-red-500/10 px-3 py-2 rounded-lg transition-colors"
              aria-label="Delete all save states"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete All {saveStates.length} States</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default MGBASaveStateManagerComponent;