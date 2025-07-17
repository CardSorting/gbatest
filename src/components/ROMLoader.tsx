import React, { useCallback, useState } from 'react';
import { Upload, FileText, Gamepad2 } from 'lucide-react';

interface ROMLoaderProps {
  onROMLoad: (data: ArrayBuffer, name: string) => void;
}

const ROMLoader: React.FC<ROMLoaderProps> = ({ onROMLoad }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleFileLoad = useCallback(async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.gba')) {
      alert('Please select a valid GBA ROM file (.gba extension)');
      return;
    }

    setIsLoading(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      onROMLoad(arrayBuffer, file.name);
    } catch (error) {
      console.error('Failed to load ROM:', error);
      alert('Failed to load ROM file. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [onROMLoad]);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileLoad(file);
    }
  }, [handleFileLoad]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const file = e.dataTransfer.files[0];
    if (file) {
      handleFileLoad(file);
    }
  }, [handleFileLoad]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  return (
    <div className="text-center py-16">
      {/* Hero Section */}
      <div className="mb-8">
        <Gamepad2 className="w-16 h-16 text-green-400 mx-auto mb-4" />
        <h2 className="text-3xl font-bold text-white mb-2">GameBoy Advance Emulator</h2>
        <p className="text-white/70 text-lg max-w-md mx-auto">
          Relive your favorite GBA games directly in your browser with this high-performance emulator.
        </p>
      </div>

      {/* File Upload Area */}
      <div
        className={`relative border-2 border-dashed rounded-2xl p-12 transition-all duration-300 ${
          isDragging 
            ? 'border-green-400 bg-green-400/10 scale-105' 
            : 'border-white/30 hover:border-white/50'
        }`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
      >
        {isLoading ? (
          <div className="space-y-4">
            <div className="w-12 h-12 border-4 border-green-400 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="text-white font-medium">Loading ROM...</p>
          </div>
        ) : (
          <>
            <Upload className="w-12 h-12 text-white/50 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">
              {isDragging ? 'Drop your ROM file here' : 'Load a GBA ROM'}
            </h3>
            <p className="text-white/60 mb-6">
              Drag and drop a .gba file or click to browse
            </p>
            
            <label className="inline-block">
              <input
                type="file"
                accept=".gba"
                onChange={handleFileSelect}
                className="hidden"
              />
              <span className="inline-flex items-center space-x-2 bg-green-500 hover:bg-green-600 text-white font-medium py-3 px-6 rounded-lg transition-colors cursor-pointer">
                <FileText className="w-5 h-5" />
                <span>Select ROM File</span>
              </span>
            </label>
          </>
        )}
      </div>

      {/* Features List */}
      <div className="mt-12 grid md:grid-cols-3 gap-6 text-left">
        <div className="bg-white/5 rounded-lg p-6">
          <div className="w-10 h-10 bg-green-500/20 rounded-lg flex items-center justify-center mb-3">
            <Gamepad2 className="w-5 h-5 text-green-400" />
          </div>
          <h4 className="font-semibold text-white mb-2">Full Compatibility</h4>
          <p className="text-white/60 text-sm">
            Supports all major GBA games with accurate emulation and high performance.
          </p>
        </div>
        
        <div className="bg-white/5 rounded-lg p-6">
          <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center mb-3">
            <Upload className="w-5 h-5 text-blue-400" />
          </div>
          <h4 className="font-semibold text-white mb-2">Save States</h4>
          <p className="text-white/60 text-sm">
            Save and load your game progress at any time with instant save states.
          </p>
        </div>
        
        <div className="bg-white/5 rounded-lg p-6">
          <div className="w-10 h-10 bg-purple-500/20 rounded-lg flex items-center justify-center mb-3">
            <FileText className="w-5 h-5 text-purple-400" />
          </div>
          <h4 className="font-semibold text-white mb-2">Browser-Based</h4>
          <p className="text-white/60 text-sm">
            No downloads required. Play directly in your browser with full keyboard support.
          </p>
        </div>
      </div>

      {/* Legal Notice */}
      <div className="mt-8 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
        <p className="text-yellow-200 text-sm">
          <strong>Legal Notice:</strong> Only use ROM files that you legally own. This emulator is for educational and preservation purposes.
        </p>
      </div>
    </div>
  );
};

export default ROMLoader;