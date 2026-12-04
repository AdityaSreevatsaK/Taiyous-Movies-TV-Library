import {useEffect,useRef,useState} from 'react';
import {THEMES,themeInfo,type Theme} from './themes';
export type ConnectionState='checking'|'connected'|'syncing'|'offline'|'error'|'signed-out'|'expired'|'pending'|'conflict';
const labels:Record<ConnectionState,string>={checking:'Connecting',connected:'Cloud connected',syncing:'Synchronising',offline:'Offline',error:'Cloud unavailable','signed-out':'Not connected',expired:'Session expired',pending:'Changes pending',conflict:'Sync conflict'};
export function LibraryHeader({theme,onTheme,state,hasLibrary,canSync,onSync,onHome,onSettings,details}:{theme:Theme;onTheme:(value:Theme)=>void;state:ConnectionState;hasLibrary:boolean;canSync:boolean;onSync:()=>void;onHome:()=>void;onSettings:()=>void;details:string}){
 const [open,setOpen]=useState(false);const info=themeInfo(theme);
 const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null);
 function close(restore=false){setOpen(false);if(restore)trigger.current?.focus();}
 useEffect(()=>{
   if(!open)return;
   const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};
   const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();setOpen(false);trigger.current?.focus();}};
   document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
   return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
 },[open]);
 return <header className="private-header unified-header">
 <div className="header-identity"><button className="screen-brand" type="button" aria-label="Movies and TV Library home" onClick={onHome}><img src={'/branding/sun-'+(info.light?'light':'dark')+'.webp'} alt="" width="44" height="44" draggable={false}/><div><strong>TAIYOU'S</strong><small>MOVIES &amp; TV LIBRARY</small></div></button>
 <div className="cloud-connect compact-cloud" ref={root}><button ref={trigger} className={'connection-badge is-'+state} type="button" aria-expanded={open} aria-controls={open?"cloud-connection-panel":undefined} onClick={()=>setOpen(v=>!v)}><svg className="connection-cloud-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M6 18a5 5 0 1 1 1-9.9A7 7 0 0 1 20 12a3 3 0 0 1-1 6Z"/><path d="m9 13 2 2 4-4" opacity={state==='connected'?1:0}/></svg><span className="connection-dot" aria-hidden="true"/><span>{labels[state]}</span><span aria-hidden="true" className="connection-chevron">⌄</span></button>
 {hasLibrary&&<button type="button" className="cloud-refresh" aria-label="Synchronise" title="Synchronise library" disabled={!canSync} onClick={onSync}><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5M5.5 8a7.5 7.5 0 0 1 13-2L20 12M4 12l1.5 6a7.5 7.5 0 0 0 13-2"/></svg></button>}
 {open&&<div id="cloud-connection-panel" className="cloud-popover"><strong>{labels[state]}</strong><p>{details}</p><p>Hugging Face sign-in · Cloudflare D1 storage</p>{hasLibrary?<button className="secondary" onClick={()=>{setOpen(false);onSettings();}}>Cloud settings</button>:<a href="/api/private/login">Sign in with Hugging Face</a>}<button type="button" className="secondary" onClick={()=>close(true)}>Close</button></div>}</div></div>
 <label className="header-theme"><span className="theme-dot" style={{background:info.bg}} aria-hidden="true"/><span className="sr-only">Colour theme</span><select value={theme} onChange={e=>onTheme(e.target.value as Theme)}>{THEMES.map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select></label></header>;
}
