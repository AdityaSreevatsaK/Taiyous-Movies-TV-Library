// Vetted ambient scenery copied from the Novel Library's static backdrop selection.
 // The title poster remains separate. Only a fixed photo ID is sent to the CDN.
export const SCENIC_BACKDROPS=[
 {photoId:'photo-1788238025184-0fc6fb3ca330',position:'center 42%',credit:'Ashwini Chaudhary',source:'https://unsplash.com/photos/starry-night-sky-over-mountains-z-u4kAj3JeY'},
 {photoId:'photo-1765921964635-946e29733faf',position:'center 49%',credit:'Dhaivat Shah',source:'https://unsplash.com/photos/starry-night-sky-over-mountains-and-a-lake-8W9nKu1PLu4'},
 {photoId:'photo-1780678839895-5db70630e0ff',position:'center 46%',credit:'Rafael Peier',source:'https://unsplash.com/photos/northern-lights-illuminate-a-starry-sky-over-snowy-mountains-XXX2uavaR38'},
 {photoId:'photo-1542810242-fdbf6379237b',position:'center 51%',credit:'Francesco Ungaro',source:'https://unsplash.com/photos/the-sun-is-setting-over-a-desert-with-sand-dunes-tSR133k8Diw'},
 {photoId:'photo-1758637689971-fe6124e7cabd',position:'center 47%',credit:'志远 杨',source:'https://unsplash.com/photos/misty-mountains-shrouded-in-blue-twilight-fog-kzH-sVU5pqs'}
] as const;
export function scenicBackdrop(id:string){let hash=2166136261;for(const c of ('screen-scenery:'+id.toLowerCase())){hash^=c.charCodeAt(0);hash=Math.imul(hash,16777619);}return SCENIC_BACKDROPS[(hash>>>0)%SCENIC_BACKDROPS.length]!;}
export function scenicUrl(id:string,width:840|1500=1500){if(!SCENIC_BACKDROPS.some(p=>p.photoId===id))throw new Error('Unknown scenic backdrop');return 'https://images.unsplash.com/'+id+'?auto=format&fit=crop&w='+width+'&q=80';}
