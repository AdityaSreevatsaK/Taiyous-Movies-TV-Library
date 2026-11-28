import React, {Suspense,lazy} from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
const PrivateApp=lazy(()=>import('./private/PrivateApp'));
const root=document.getElementById('root');
if(!root)throw new Error('Application root missing');
createRoot(root).render(<React.StrictMode>{window.location.pathname.replace(/\/$/,'')==='/private'?<Suspense fallback={<p>Loading private library…</p>}><PrivateApp/></Suspense>:<App/>}</React.StrictMode>);
