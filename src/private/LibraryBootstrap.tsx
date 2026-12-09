import './library-bootstrap.css';
export function LibraryBootstrap({checking=false}:{checking?:boolean}){
 return <main className="library-bootstrap" role="status" aria-live="polite" aria-busy="true"><div className="library-bootstrap-mark" aria-hidden="true">✦</div><strong>Taiyou's Movies &amp; TV Library</strong><span>{checking?'Checking your private catalogue…':'Opening your library…'}</span></main>;
}
