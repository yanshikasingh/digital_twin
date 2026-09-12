/**
 * core/Logger.js
 *
 * Structured logger supporting levels: DEBUG, INFO, WARNING, ERROR.
 */
class Logger {
    static LEVELS = {
        DEBUG: 0,
        INFO: 1,
        WARNING: 2,
        ERROR: 3
    };

    static currentLevel = Logger.LEVELS.DEBUG;

    /**
     * Set active logging level by string name.
     * @param {string} levelName - 'DEBUG', 'INFO', 'WARNING', or 'ERROR'
     */
    static setLevel(levelName) {
        const name = levelName.toUpperCase();
        if (Logger.LEVELS[name] !== undefined) {
            Logger.currentLevel = Logger.LEVELS[name];
        }
    }

    static debug(message, ...args) {
        if (Logger.currentLevel <= Logger.LEVELS.DEBUG) {
            console.log(`%c[DEBUG] %c${message}`, 'color: #94a3b8; font-weight: bold;', 'color: inherit;', ...args);
        }
    }

    static info(message, ...args) {
        if (Logger.currentLevel <= Logger.LEVELS.INFO) {
            console.info(`%c[INFO] %c${message}`, 'color: #3b82f6; font-weight: bold;', 'color: inherit;', ...args);
        }
    }

    static warn(message, ...args) {
        if (Logger.currentLevel <= Logger.LEVELS.WARNING) {
            console.warn(`%c[WARN] %c${message}`, 'color: #f59e0b; font-weight: bold;', 'color: inherit;', ...args);
        }
    }

    static error(message, ...args) {
        if (Logger.currentLevel <= Logger.LEVELS.ERROR) {
            console.error(`%c[ERROR] %c${message}`, 'color: #ef4444; font-weight: bold;', 'color: inherit;', ...args);
        }
    }
}

// Attach to window
window.Logger = Logger;
