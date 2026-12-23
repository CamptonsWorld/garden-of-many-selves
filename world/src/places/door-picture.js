// Only the approached door needs a large texture. Keep a small fallback for the return walk.
export function doorPicture(loader, view, sources, colorSpace) {
  let thumbnail, full, pending = false, close = false, failed = false;
  function show(texture) {
    texture.colorSpace = colorSpace;
    const first = !view.map;
    view.map = texture;
    if (first) view.needsUpdate = true;
  }
  function small(texture) {thumbnail=texture;if(!full)show(texture)}
  // The Cove ships a single compact vista. Reuse it at both distances.
  if (sources.id === 'cove') {
    loader.load(sources.vista, small, undefined, () => loader.load(sources.painting, small));
    return () => {};
  }
  loader.load(sources.vista.replace('vistas/', 'vistas/small/'),small,undefined,
    ()=>loader.load(sources.painting,small));
  return function approach(near) {
    close=near;
    if(!close){
      if(full && thumbnail){show(thumbnail);full.dispose();full=null}
      return;
    }
    if(pending || full || failed)return;
    pending=true;
    loader.load(sources.vista,texture=>{
      pending=false;
      if(!close){texture.dispose();return}
      full=texture;show(texture);
    },undefined,()=>{pending=false;failed=true});
  };
}
