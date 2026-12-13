// Adapted from Novel Library PR #163; keep the Movies & TV palette and persistence.
import {useEffect,useId,useRef,useState} from 'react';
import {THEMES,themeInfo,type Theme} from './themes';
import './theme-switcher.css';

export default function ThemeSwitcher({value,onChange}:{value:Theme;onChange:(theme:Theme)=>void}){
 const [open,setOpen]=useState(false),root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null);
 const id=useId(),selected=themeInfo(value);
 const close=()=>{setOpen(false);trigger.current?.focus();};
 useEffect(()=>{
  if(!open)return;
  panel.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
  const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();setOpen(false);trigger.current?.focus();}};
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
 },[open]);
 return <div className="theme-menu-root" ref={root} onBlur={event=>{if(event.relatedTarget instanceof Node&&!event.currentTarget.contains(event.relatedTarget))setOpen(false);}}>
  <button ref={trigger} type="button" className="theme-next-button" aria-expanded={open} aria-controls={open?id:undefined} aria-label={'Choose colour theme, currently '+selected.name} onClick={()=>setOpen(v=>!v)}>
   <span className="theme-dot" style={{background:selected.bg}} aria-hidden="true"/><span>{selected.name}</span><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
  </button>
  {open&&<div ref={panel} id={id} className="theme-menu-panel" role="group" aria-label="Choose colour theme">
   <span className="theme-menu-caption">Choose a theme</span>
   <div className="theme-menu-grid" onKeyDown={event=>{
    const buttons=Array.from(event.currentTarget.querySelectorAll('button')),index=buttons.indexOf(document.activeElement as HTMLButtonElement);
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-2,ArrowDown:2}[event.key as 'ArrowLeft'|'ArrowRight'|'ArrowUp'|'ArrowDown'];
    if(delta!==undefined&&index>=0){event.preventDefault();buttons[(index+delta+buttons.length)%buttons.length]?.focus();}
   }}>{THEMES.map(option=><button key={option.id} type="button" className="theme-menu-choice" aria-label={'Use '+option.name+' theme'} aria-pressed={value===option.id} onClick={()=>{onChange(option.id);close();}}>
    <span className="theme-menu-preview" style={{background:option.bg,color:option.accent}} aria-hidden="true">{value===option.id&&<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="m5 12 4 4L19 6"/></svg>}</span><span>{option.name}</span>
   </button>)}</div>
  </div>}
 </div>;
}
