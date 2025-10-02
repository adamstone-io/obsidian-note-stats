import { App, Plugin, PluginSettingTab, Setting, TFile, moment } from 'obsidian';

/**
 * Defines the structure for storing statistics for a single note.
 */
interface NoteStats {
  count: number;
  /** The timestamp of the most recent view, in ISO 8601 format. */
  lastAccessed: string;
  /** A list of all view timestamps for the note. */
  viewHistory: string[];
}

/**
 * Defines the structure for the plugin's settings, which holds all tracked note data.
 */
interface NoteOpenTrackerSettings {
  noteData: Record<string, NoteStats>;
}

// The default settings for the plugin when it's first loaded.
const DEFAULT_SETTINGS: NoteOpenTrackerSettings = {
  noteData: {},
};

export default class NoteOpenTrackerPlugin extends Plugin {
  settings: NoteOpenTrackerSettings;
  statusBarItemEl: HTMLElement;

  async onload() {
    await this.loadSettings();

    this.statusBarItemEl = this.addStatusBarItem();

    // Registers an event listener that triggers when a new file is opened.
    // Every time a file is opened, track the view and then update the status bar.
    this.registerEvent(
      this.app.workspace.on('file-open', (file) => {
        this.trackFileOpen(file);
        this.updateStatusBar(file);
      })
    );
    
    // Initialize the status bar with the stats of the currently active file when the plugin loads.
    this.updateStatusBar(this.app.workspace.getActiveFile());

    this.addSettingTab(new NoteOpenTrackerSettingTab(this.app, this));
  }

  onunload() {
    this.statusBarItemEl.remove();
  }

  /**
   * Records a new view for a given file, creating a new record if one doesn't exist.
   * This function is responsible for all data tracking and saving.
   * @param file The file that was just opened.
   */
  async trackFileOpen(file: TFile | null) {
    if (!file) return; // Do nothing if no file is open

    const path = file.path;
    const currentDate = new Date().toISOString();
    const existingData = this.settings.noteData[path];

    if (existingData) {
      // If a record for this note already exists, update it.
      existingData.count++;
      existingData.lastAccessed = currentDate;
      existingData.viewHistory.push(currentDate);
    } else {
      // If this is the first time opening this note, create a new record.
      this.settings.noteData[path] = {
        count: 1,
        lastAccessed: currentDate,
        viewHistory: [currentDate],
      };
    }

    await this.saveSettings();
  }

  /**
   * Updates the text of the status bar item to reflect the stats of the given file.
   * Displays the total view count and the timestamp of the *previous* view.
   * @param file The currently active file to display stats for.
   */
  updateStatusBar(file: TFile | null) {
    if (file) {
      const data = this.settings.noteData[file.path];
      if (data) {
        // Default text if there's no previous history.
        let lastAccessedFormatted = 'N/A'; 

        // A "previous" view exists only if there are more than 1 entries in the history,
        // because the current view has already been added to the array by trackFileOpen().
        if (data.viewHistory.length > 1) {
          // Get the second-to-last item from the history array, which represents the previous access.
          const previousAccess = data.viewHistory[data.viewHistory.length - 2];
          lastAccessedFormatted = moment(previousAccess).format('DD/MM/YYYY HH:mm');
        }
        
        this.statusBarItemEl.setText(`Opened: ${data.count} | Last: ${lastAccessedFormatted}`);
      } else {
        // Handles a note that has never been tracked before.
        this.statusBarItemEl.setText('Opened: 0 times');
      }
    } else {
      // Clear the status bar if no file is open.
      this.statusBarItemEl.setText('');
    }
  }

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }
}

class NoteOpenTrackerSettingTab extends PluginSettingTab {
  plugin: NoteOpenTrackerPlugin;

  constructor(app: App, plugin: NoteOpenTrackerPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl('h2', { text: 'Note Stats Tracker Settings' });
    // TODO: Add settings for the plugin, such as date format or history length.
  }
}
