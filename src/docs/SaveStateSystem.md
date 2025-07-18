# GBA Emulator Save State System Documentation

## Overview

The save state system provides comprehensive functionality for saving, loading, and managing game states in the GBA emulator. It uses browser localStorage for persistence and includes features like screenshots, import/export, and metadata management.

## Architecture

### Core Components

1. **SaveStateUtils** (`src/utils/saveStateUtils.ts`)
   - Centralized save state management
   - Storage operations with error handling
   - Import/export functionality
   - Storage quota management

2. **SaveStateManager** (`src/components/SaveStateManager.tsx`)
   - UI component for save state management
   - Screenshot capture
   - User interaction handling

### Data Structure

```typescript
interface SaveState {
  id: string;           // Unique identifier
  name: string;         // User-friendly name
  timestamp: Date;      // Creation timestamp
  screenshot?: string;  // Base64 screenshot data
  romName: string;      // Associated ROM name
  data: ArrayBuffer;    // Emulator state data
  size: number;         // Data size in bytes
  version: string;      // Format version
}
```

## Storage Format

### Key Structure
- **Format**: `gba_saves_{romName}`
- **Example**: `gba_saves_Pokemon Unbound (v2.1.1.1)`

### Data Serialization
- **ArrayBuffer** → **Uint8Array** → **number[]** for JSON storage
- **Date** → **ISO string** for JSON storage
- **Compression**: Future support for LZ compression

## Features

### ✅ Current Features
- **Save State Creation**: Capture emulator state with screenshots
- **Save State Loading**: Restore emulator state from saved data
- **Multiple Save States**: Unlimited saves per ROM (configurable limit)
- **Screenshots**: Visual previews for each save state
- **Import/Export**: 
  - Individual save states as `.sav` files
  - Bulk export/import as `.json` files
- **Metadata Management**: Names, timestamps, and statistics
- **Storage Management**: Automatic cleanup on quota exceeded
- **Cross-ROM Support**: Separate storage for each ROM

### 🔄 Enhanced Features (New)
- **Storage Statistics**: Usage tracking and reporting
- **Bulk Operations**: Export/import all save states for a ROM
- **Name Editing**: Rename save states after creation
- **Duplicate Detection**: Prevent identical save states
- **Version Migration**: Handle format changes gracefully
- **Storage Quota Handling**: Automatic cleanup when storage is full

## Usage Examples

### Creating a Save State
```typescript
// From emulator
const saveData = emulator.freeze();
const screenshot = canvas.toDataURL('image/png');

const saveState = SaveStateUtils.createSaveState(
  'Pokemon Unbound',
  saveData,
  screenshot,
  'Before Elite Four'
);
```

### Loading a Save State
```typescript
const state = SaveStateUtils.getSaveState('Pokemon Unbound', stateId);
if (state) {
  emulator.defrost(state.data);
}
```

### Exporting Save States
```typescript
// Export all save states for a ROM
const blob = SaveStateUtils.exportSaveStates('Pokemon Unbound');
saveAs(blob, 'Pokemon_Unbound_save_states.json');

// Export individual save state
const state = SaveStateUtils.getSaveState('Pokemon Unbound', stateId);
const blob = new Blob([state.data], { type: 'application/octet-stream' });
saveAs(blob, `${state.name}.sav`);
```

### Importing Save States
```typescript
// Import from file
const file = /* File from input */;
const importedCount = await SaveStateUtils.importSaveStates(file, 'Pokemon Unbound');
console.log(`Imported ${importedCount} save states`);
```

### Storage Statistics
```typescript
const stats = SaveStateUtils.getStorageStats('Pokemon Unbound');
console.log({
  count: stats.count,
  totalSize: `${(stats.totalSize / 1024 / 1024).toFixed(2)} MB`,
  oldestSave: stats.oldestSave,
  newestSave: stats.newestSave
});
```

## Storage Limits

- **Maximum Save States**: 50 per ROM (configurable)
- **Storage Type**: Browser localStorage
- **Typical Size**: 1-5MB per save state (varies by game)
- **Browser Limits**: ~5-10MB total per domain

## Error Handling

### Storage Quota Exceeded
- Automatic removal of oldest 25% of save states
- User notification via console warnings
- Graceful degradation

### Data Corruption
- Validation on load
- Invalid data is skipped with warning
- Empty array returned for corrupted storage

### Import Errors
- Format validation
- Duplicate detection
- User-friendly error messages

## Browser Compatibility

- **localStorage**: All modern browsers
- **ArrayBuffer**: All modern browsers
- **File API**: All modern browsers (for import/export)
- **Blob**: All modern browsers

## Future Enhancements

### Planned Features
- **Cloud Sync**: Integration with cloud storage services
- **Compression**: LZ-based compression for smaller storage
- **Auto-Save**: Periodic automatic save states
- **Save State Notes**: User notes for each save
- **Categories**: Organize save states by category
- **Search/Filter**: Find save states by name or date

### Technical Improvements
- **IndexedDB**: Migrate from localStorage for larger capacity
- **Web Workers**: Background save operations
- **Compression**: Implement actual compression algorithms
- **Encryption**: Optional save state encryption

## Troubleshooting

### Common Issues

1. **Save states not persisting**
   - Check browser localStorage is enabled
   - Verify storage quota not exceeded
   - Check console for error messages

2. **Import failing**
   - Ensure file format is correct (.json or .sav)
   - Check file size (large files may exceed limits)
   - Verify ROM name matches current game

3. **Screenshots not working**
   - Ensure canvas is available and visible
   - Check browser permissions for canvas access
   - Verify emulator is running

### Debug Commands
```javascript
// Check storage usage
console.log(localStorage.getItem('gba_saves_Pokemon Unbound'));

// List all ROMs with save states
console.log(SaveStateUtils.getROMSWithSaveStates());

// Clear all save states for a ROM
SaveStateUtils.clearSaveStates('Pokemon Unbound');
