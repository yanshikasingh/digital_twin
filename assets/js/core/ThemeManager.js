/**
 * core/ThemeManager.js
 *
 * Coordinates color variables between DOM CSS themes and Three.js canvas renders.
 */
class ThemeManagerClass {
    constructor() {
        this.currentTheme = 'dark';
        
        if (window.EventBus) {
            window.EventBus.subscribe('state:changed', (state) => {
                if (state.theme && state.theme !== this.currentTheme) {
                    this.setTheme(state.theme);
                }
            });
        }
    }

    setTheme(themeName) {
        this.currentTheme = themeName;
        document.documentElement.setAttribute('data-theme', themeName);
        
        // Broadcast theme change to update canvas colors
        if (window.EventBus) {
            window.EventBus.publish('theme:updated', themeName);
        }
        
        if (window.Logger) {
            Logger.info(`[ThemeManager] Theme changed to: ${themeName}`);
        }
    }

    getThemeColors() {
        const style = getComputedStyle(document.documentElement);
        return {
            background: style.getPropertyValue('--bg-primary').trim(),
            foreground: style.getPropertyValue('--text-primary').trim(),
            accent: style.getPropertyValue('--accent-color').trim(),
            gridColor: style.getPropertyValue('--grid-color').trim()
        };
    }
}

window.ThemeManager = new ThemeManagerClass();
