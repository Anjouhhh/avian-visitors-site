// The bird library. index.html runs this file as its own module script, so
// the downloads start as soon as it and birds.json arrive. They do not wait
// for the rest of the page's modules to load and run. visitors.js imports
// the same instance.
import birds from '../assets/birds/web/birds.json' with {type:'json'};
const root='assets/birds/';

// Detached sources keep the files available to a disconnected tab. The
// browser counts these reads as part of page load. Only the visible prints
// request a decode. Each pose loads its AVIF web copy (tools/birds.py), or
// the source PNG where AVIF does not decode. All requests start at once:
// GitHub Pages multiplexes them over HTTP/2 and a local server gets the
// browser's six connections per host.
function load(image,src,fallback) {
  return new Promise((resolve,reject)=>{
    image.onload=resolve;
    image.onerror=fallback?()=>{image.onerror=reject;image.src=fallback}:reject;
    image.src=src;
  });
}
async function fill() {
  const species=birds.species.map((s,id)=>({...s,id}));
  const poses=species.flatMap(s=>s.poses), masks=new Image();
  await Promise.all([load(masks,root+'web/masks.webp'),...poses.map((pose,i)=>{
    // masks.webp holds the 148 px collage masks, eight to a row.
    pose.mask={sheet:masks,x:148*(i%8),y:148*Math.floor(i/8)};
    const source=pose.source=new Image();
    source.decoding='async';source.fetchPriority='low';
    return load(source,root+'web/'+pose.file+'.avif',root+'illustrations/'+pose.file+'.png');
  })]);
  performance.mark('birds-ready');
  return species;
}
export const library=fill();
