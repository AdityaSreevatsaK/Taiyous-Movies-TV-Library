// Owner-authorised manual or one-time isolated cleanup. No permanent write workflow or credentials stored.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export const REPO='AdityaSreevatsaK/Taiyous-Movies-TV-Library';
const DAY=86400000;
export function eligibleArtifact(a,m,run,openHeads,now=Date.now()){
 const age=a.name==='movies-tv-synthetic-previews'?1:a.name==='movies-tv-browser-failure'?7:null;
 return age!==null&&a.id===m.id&&a.name===m.name&&a.size_in_bytes===m.bytes&&a.created_at===m.createdAt&&!a.expired&&now-Date.parse(a.created_at)>=age*DAY&&a.workflow_run?.id===m.runId&&a.workflow_run?.head_sha===m.headSha&&run?.id===m.runId&&run.head_sha===m.headSha&&run.status==='completed'&&!openHeads.has(run.head_branch)&&!openHeads.has(run.head_sha);
}
export function eligibleRun(run,m,openHeads,artifacts){
 return run?.id===m.id&&run.workflow_id===m.workflow&&run.status==='completed'&&[422649442,422286486].includes(run.workflow_id)&&!openHeads.has(run.head_branch)&&!openHeads.has(run.head_sha)&&artifacts.length===0;
}
const gh=(args)=>execFileSync('gh',args,{encoding:'utf8',maxBuffer:32*1024*1024,stdio:['ignore','pipe','pipe']});
const api=(path)=>JSON.parse(gh(['api','repos/'+REPO+'/'+path]));
const list=(path,key)=>{const pages=JSON.parse(gh(['api','--paginate','--slurp','repos/'+REPO+'/'+path]));return pages.flatMap(p=>key?p[key]:p)};
const remove=(path)=>gh(['api','--method','DELETE','repos/'+REPO+'/'+path]);
export function main(args){
 if(args.length>1||(args.length===1&&args[0]!=='--apply'))throw Error('Use no arguments for dry run, or --apply for the reviewed allowlist.');
 const apply=args[0]==='--apply',manifest=JSON.parse(readFileSync(new URL('./actions-housekeeping-20261221.json',import.meta.url),'utf8'));
 if(manifest.repo!==REPO||new Set(manifest.artifacts.map(a=>a.id)).size!==manifest.artifacts.length||new Set(manifest.runs.map(r=>r.id)).size!==manifest.runs.length)throw Error('Invalid manifest');
 const open=()=>new Set(list('pulls?state=open&per_page=100').flatMap(p=>[p.head.sha,p.head.ref]));
 const snapshot=()=>list('actions/artifacts?per_page=100','artifacts');
 const inventory=snapshot(),byId=new Map(inventory.map(a=>[a.id,a])),protectedIds=new Set(manifest.preserveArtifactIds);
 const masterPreviews=inventory.filter(a=>a.name==='movies-tv-synthetic-previews'&&a.workflow_run?.head_branch==='master').sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));
 if(masterPreviews[0])protectedIds.add(masterPreviews[0].id);
 const heads=open(),runCache=new Map(),plan=[];
 for(const m of manifest.artifacts){const a=byId.get(m.id);if(!a||protectedIds.has(m.id))continue;if(!runCache.has(m.runId))runCache.set(m.runId,api('actions/runs/'+m.runId));if(eligibleArtifact(a,m,runCache.get(m.runId),heads))plan.push(m);}
 const retired=[];
 for(const m of manifest.runs){let r;try{r=api('actions/runs/'+m.id);}catch(e){if(String(e.stderr??'').includes('404'))continue;throw e;}if(eligibleRun(r,m,heads,list('actions/runs/'+m.id+'/artifacts?per_page=100','artifacts')))retired.push(m);}
 console.log(JSON.stringify({mode:apply?'apply':'dry-run',inventoryCount:inventory.length,inventoryBytes:inventory.reduce((s,a)=>s+a.size_in_bytes,0),artifactCandidates:plan.length,candidateBytes:plan.reduce((s,a)=>s+a.bytes,0),runCandidates:retired.map(m=>m.id)},null,2));
 if(!apply)return;
 let deleted=0,bytes=0,runs=0;
 try{
 for(const m of plan){const a=api('actions/artifacts/'+m.id),r=api('actions/runs/'+m.runId);if(!eligibleArtifact(a,m,r,open()))continue;remove('actions/artifacts/'+m.id);deleted++;bytes+=m.bytes;console.log('Deleted artefact '+m.id+' ('+m.bytes+' bytes)');}
 for(const m of retired){const r=api('actions/runs/'+m.id);if(!eligibleRun(r,m,open(),list('actions/runs/'+m.id+'/artifacts?per_page=100','artifacts')))continue;remove('actions/runs/'+m.id);runs++;console.log('Deleted superseded run '+m.id);}
 }finally{console.log(JSON.stringify({deleted,confirmedDeletedBytes:bytes,deletedRuns:runs}));const after=snapshot();console.log(JSON.stringify({remainingArtifacts:after.length,remainingBytes:after.reduce((s,a)=>s+a.size_in_bytes,0)}));}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main(process.argv.slice(2));
