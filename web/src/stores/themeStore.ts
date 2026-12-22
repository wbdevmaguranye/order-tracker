import { create } from 'zustand';

export type Theme = 'light' | 'dark';

// The script in index.html has already put the right class on <html>; start from that.
const initialTheme: Theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';

interface ThemeState {
  theme: Theme;
  toggleTheme: () => void;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: initialTheme,
  toggleTheme: () => {
    const next: Theme = get().theme === 'dark' ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', next === 'dark'); 
    localStorage.setItem('theme', next); 
    set({ theme: next });
  },
}));
