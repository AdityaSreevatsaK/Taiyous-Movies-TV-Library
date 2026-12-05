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
 <div className="cloud-connect novel-cloud" ref={root}><button ref={trigger} className={'cloud-status-toggle is-'+state} type="button" aria-label={labels[state]} title={labels[state]+' · Open cloud settings'} aria-expanded={open} aria-controls={open?"cloud-connection-panel":undefined} onClick={()=>setOpen(v=>!v)}><span className="cloud-status-icon" aria-hidden="true"><svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9"/></svg><span className={'cloud-status-dot is-'+(state==='connected'?'connected':state==='syncing'||state==='checking'||state==='pending'?'pending':'disconnected')}/></span></button>
 {open&&<div id="cloud-connection-panel" className="cloud-popover"><strong>{labels[state]}</strong><p>{details}</p><p>Hugging Face sign-in · Cloudflare D1 storage</p>{hasLibrary?<><button type="button" className="secondary" aria-label="Synchronise" disabled={!canSync} onClick={()=>{close(true);onSync();}}>Refresh cloud</button><button className="secondary" onClick={()=>{setOpen(false);onSettings();}}>Cloud settings</button></>:<a href="/api/private/login">Sign in with Hugging Face</a>}<button type="button" className="secondary" onClick={()=>close(true)}>Close</button></div>}</div></div>
 <label className="header-theme"><span className="theme-dot" style={{background:info.bg}} aria-hidden="true"/><span className="sr-only">Colour theme</span><select value={theme} onChange={e=>onTheme(e.target.value as Theme)}>{THEMES.map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select></label></header>;
}
