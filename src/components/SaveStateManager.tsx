import React, { useState, useEffect } from 'react';
import { X, Save, Download, Upload, Trash2, Clock, Edit2 } from './icons';
import { saveAs } from 'file-saver';
import { SaveStateManager as SaveStateUtils, SaveState } from '../utils/saveStateUtils';

interface SaveStateManagerProps {
  isOpen: boolean;
  onClose: () => void;
  emulatorRef: any;
  romName: string;
}

const SaveStateManager: React.FC<SaveStateManagerProps> = ({ 
  isOpen, 
  onClose, 
  emulatorRef, 
  romName 
}) => {
  const [saveStates, setSaveStates] = useState<SaveState[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [storageStats, setStorageStats] = useState<ReturnType<typeof SaveStateUtils.getStorageStats> | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadSaveStates();
    }
  }, [romName, isOpen]);

  const loadSaveStates = () => {
    try {
      const states = SaveStateUtils.loadSaveStates(romName);
      setSaveStates(states);
      setStorageStats(SaveStateUtils.getStorageStats(romName));
    } catch (error) {
      console.error('Failed to load save states:', error);
    }
  };

  const createSaveState = async () => {
    if (!emulatorRef) return;

    try {
      const saveData = emulatorRef.freeze();
      const screenshot = await captureScreenshot();
      
      const newState = SaveStateUtils.createSaveState(
        romName,
        saveData,
        screenshot,
        `Save ${saveStates.length + 1}`
      );

      setSaveStates(prev => [...prev, newState]);
      setStorageStats(SaveStateUtils.getStorageStats(romName));
    } catch (error) {
      console.error('Failed to create save state:', error);
      alert('Failed to create save state');
    }
  };

  const loadSaveState = (state: SaveState) => {
    if (!emulatorRef) return;

    try {
      emulatorRef.defrost(state.data);
      alert(`Loaded: ${state.name}`);
      onClose();
    } catch (error) {
      console.error('Failed to load save state:', error);
      alert('Failed to load save state');
    }
  };

  const deleteSaveState = (stateId: string) => {
    if (confirm('Are you sure you want to delete this save state?')) {
      SaveStateUtils.deleteSaveState(romName, stateId);
      setSaveStates(prev => prev.filter(state => state.id !== stateId));
      setStorageStats(SaveStateUtils.getStorageStats(romName));
    }
  };

  const startEditing = (state: SaveState) => {
    setEditingId(state.id);
    setEditingName(state.name);
  };

  const saveEdit = () => {
    if (editingId && editingName.trim()) {
      SaveStateUtils.updateSaveState(romName, editingId, { name: editingName.trim() });
      setSaveStates(SaveStateUtils.loadSaveStates(romName));
      setEditingId(null);
      setEditingName('');
    }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingName('');
  };

  const exportSaveState = (state: SaveState) => {
    const blob = new Blob([state.data], { type: 'application/octet-stream' });
    saveAs(blob, `${romName}_${state.name}.sav`);
  };

  const exportAllSaveStates = () => {
    const blob = SaveStateUtils.exportSaveStates(romName);
    saveAs(blob, `${romName}_save_states.json`);
  };

  const importSaveStates = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,.sav';
    input.multiple = true;
    input.onchange = async (e) => {
      const files = (e.target as HTMLInputElement).files;
      if (!files) return;

      let importedCount = 0;
      for (const file of Array.from(files)) {
        try {
          const count = await SaveStateUtils.importSaveStates(file, romName);
          importedCount += count;
        } catch (error) {
          console.error('Failed to import file:', file.name, error);
        }
      }

      if (importedCount > 0) {
        setSaveStates(SaveStateUtils.loadSaveStates(romName));
        setStorageStats(SaveStateUtils.getStorageStats(romName));
        alert(`Imported ${importedCount} save state${importedCount !== 1 ? 's' : ''}`);
      }
    };
    input.click();
  };

  const clearAllSaveStates = () => {
    if (confirm(`Are you sure you want to delete all ${saveStates.length} save states for ${romName}?`)) {
      SaveStateUtils.clearSaveStates(romName);
      setSaveStates([]);
      setStorageStats(SaveStateUtils.getStorageStats(romName));
    }
  };

  const captureScreenshot = async (): Promise<string | undefined> => {
    try {
      if (emulatorRef && emulatorRef.video && emulatorRef.video.canvas) {
        return emulatorRef.video.canvas.toDataURL('image/png');
      }
    } catch (error) {
      console.error('Failed to capture screenshot:', error);
    }
    return undefined;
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
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-gray-900 rounded-2xl border border-white/10 max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-white/10">
          <div>
            <h2 className="text-xl font-bold text-white">Save States</h2>
            {storageStats && (
              <p className="text-sm text-white/60 mt-1">
                {storageStats.count} save state{storageStats.count !== 1 ? 's' : ''} • 
                {formatFileSize(storageStats.totalSize)} total
              </p>
            )}
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={exportAllSaveStates}
              className="p-2 hover:bg-white/10 rounded-lg transition-colors"
              title="Export All Save States"
            >
              <Download className="w-5 h-5 text-white" />
            </button>
            <button
              onClick={importSaveStates}
              className="p-2 hover:bg-white/10 rounded-lg transition-colors"
              title="Import Save States"
            >
              <Upload className="w-5 h-5 text-white" />
            </button>
            <button
              onClick={createSaveState}
              className="flex items-center space-x-2 bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-lg transition-colors"
              disabled={!emulatorRef}
            >
              <Save className="w-4 h-4" />
              <span>Create Save</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-white/10 rounded-lg transition-colors"
            >
              <X className="w-5 h-5 text-white" />
            </button>
          </div>
        </div>

        <div className="p-6">
          {saveStates.length === 0 ? (
            <div className="text-center py-12">
              <Save className="w-12 h-12 text-white/30 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-white mb-2">No Save States</h3>
              <p className="text-white/60 mb-4">
                Create your first save state to preserve your game progress.
              </p>
              <button
                onClick={createSaveState}
                className="bg-green-500 hover:bg-green-600 text-white px-6 py-2 rounded-lg transition-colors"
                disabled={!emulatorRef}
              >
                Create Save State
              </button>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {saveStates.map((state) => (
                <div
                  key={state.id}
                  className={`bg-white/5 rounded-lg border transition-all cursor-pointer ${
                    selectedSlot === state.id 
                      ? 'border-green-400 bg-green-400/10' 
                      : 'border-white/10 hover:border-white/20'
                  }`}
                  onClick={() => setSelectedSlot(state.id)}
                >
                  {/* Screenshot */}
                  <div className="aspect-[3/2] bg-gray-800 rounded-t-lg overflow-hidden">
                    {state.screenshot ? (
                      <img
                        src={state.screenshot}
                        alt={state.name}
                        className="w-full h-full object-cover"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Save className="w-8 h-8 text-white/30" />
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="p-4">
                    {editingId === state.id ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveEdit();
                            if (e.key === 'Escape') cancelEdit();
                          }}
                          className="w-full px-2 py-1 bg-gray-800 border border-white/20 rounded text-white text-sm"
                          autoFocus
                        />
                        <div className="flex space-x-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              saveEdit();
                            }}
                            className="flex-1 bg-green-500 hover:bg-green-600 text-white py-1 px-2 rounded text-xs"
                          >
                            Save
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              cancelEdit();
                            }}
                            className="flex-1 bg-gray-500 hover:bg-gray-600 text-white py-1 px-2 rounded text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <h4 className="font-medium text-white mb-1">{state.name}</h4>
                        <div className="flex items-center space-x-1 text-white/60 text-sm mb-2">
                          <Clock className="w-3 h-3" />
                          <span>{formatTimestamp(state.timestamp)}</span>
                        </div>
                        <div className="text-white/40 text-xs mb-2">
                          {formatFileSize(state.size)}
                        </div>
                      </>
                    )}

                    {/* Actions */}
                    <div className="flex space-x-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          loadSaveState(state);
                        }}
                        className="flex-1 bg-blue-500 hover:bg-blue-600 text-white py-1 px-2 rounded text-sm transition-colors"
                      >
                        Load
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          startEditing(state);
                        }}
                        className="p-1 bg-white/10 hover:bg-white/20 rounded transition-colors"
                        title="Rename"
                      >
                        <Edit2 className="w-4 h-4 text-white" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          exportSaveState(state);
                        }}
                        className="p-1 bg-white/10 hover:bg-white/20 rounded transition-colors"
                        title="Export"
                      >
                        <Download className="w-4 h-4 text-white" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteSaveState(state.id);
                        }}
                        className="p-1 bg-red-500/20 hover:bg-red-500/40 rounded transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4 text-red-400" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quick Actions */}
        {saveStates.length > 0 && (
          <div className="p-6 border-t border-white/10">
            <div className="flex items-center justify-between">
              <p className="text-white/60 text-sm">
                {storageStats?.count || 0} save state{storageStats?.count !== 1 ? 's' : ''} for {romName}
              </p>
              <div className="flex space-x-2">
                <button
                  onClick={clearAllSaveStates}
                  className="text-red-400 hover:text-red-300 text-sm transition-colors"
                >
                  Clear All
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SaveStateManager;
