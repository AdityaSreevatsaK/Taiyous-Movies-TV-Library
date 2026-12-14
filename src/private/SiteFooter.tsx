// Adapted from Novel Library PR #159; public navigation only.
import './site-footer.css';
export default function SiteFooter({onCredits}:{onCredits?:()=>void}){
 return <footer className="library-footer">
  <a className="site-hub-link" href="https://taiyous-shared-core.pages.dev/" rel="noreferrer" referrerPolicy="no-referrer"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7"/></svg>Back to Taiyou Hub</a>
  {onCredits&&<button type="button" className="credits-link" onClick={onCredits}>About &amp; credits</button>}
  <span className="site-credit-text">© {new Date().getFullYear()} Taiyou's Movies &amp; TV Library <span aria-hidden="true">·</span> Created by Taiyou</span>
 </footer>;
}
