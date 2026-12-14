// Palette names follow Taiyou's Novel Library. Charcoal preserves the cinema gold accent.
export const THEMES=[
  {
    "id": "dark",
    "name": "Charcoal",
    "bg": "#111214",
    "accent": "#e3bd76",
    "light": false
  },
  {
    "id": "plum",
    "name": "Plum",
    "bg": "#211b2a",
    "accent": "#e2b3df",
    "light": false
  },
  {
    "id": "sage",
    "name": "Sage",
    "bg": "#dce7d7",
    "accent": "#42724e",
    "light": true
  },
  {
    "id": "sepia",
    "name": "Sepia",
    "bg": "#f1e9db",
    "accent": "#6b6381",
    "light": true
  }
] as const;
export type Theme=typeof THEMES[number]['id'];
export const THEME_KEY='taiyou.screen.theme.v1';
export function isTheme(value:unknown):value is Theme{return THEMES.some(t=>t.id===value);}
export function themeInfo(value:Theme){return THEMES.find(t=>t.id===value)??THEMES[0];}
export function readTheme():Theme{try{const value=localStorage.getItem(THEME_KEY);return isTheme(value)?value:'dark';}catch{return 'dark';}}
export function saveTheme(value:Theme){try{localStorage.setItem(THEME_KEY,value);}catch{/* Display remains usable with blocked storage. */}}
export function applyTheme(value:Theme){const theme=themeInfo(value);document.documentElement.dataset.screenTheme=value;document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.setAttribute('href','/branding/favicon-transparent-'+(theme.light?'light':'dark')+'.svg');document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme.bg);}
