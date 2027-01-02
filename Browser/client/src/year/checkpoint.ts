// Keep the exact value we loaded or wrote. A stale tab can have a higher
// simulation time or revision than the current village, especially after reset.
export function openCheckpoint<T>(key:string,decode:(raw:string)=>T){
  const backup=key+'-old'
  let expected:string|null=null,valid=false,unavailable=false
  let fallback:string|null=null
  let value:T|undefined
  try{
    expected=localStorage.getItem(key)
    if(expected){
      try{value=decode(expected);valid=true}catch{/* Leave the last good backup intact. */}
    }
    if(!valid){
      fallback=localStorage.getItem(backup)
      if(fallback)try{value=decode(fallback)}catch{/* Both copies unreadable. */}
    }
  }catch{unavailable=true}

  // A quota failure can leave two tabs running on the backup alone. A
  // reset in either tab then changes only that key, not the empty primary.
  function watches(storageKey:string|null){
    return storageKey===null||storageKey===key||(!valid&&storageKey===backup)
  }
  function replaced(){
    return localStorage.getItem(key)!==expected||(!valid&&localStorage.getItem(backup)!==fallback)
  }
  function changed(){
    if(unavailable)return false
    try{return replaced()}catch{return false}
  }
  function write(payload:string|null){
    if(unavailable)return 'unavailable'
    try{
      if(replaced())return 'stale'
      if(payload===null){
        // Remove the only usable copy last. A failed recovery write
        // can leave the primary corrupt and the backup as the real save.
        if(valid)localStorage.removeItem(backup)
        localStorage.removeItem(key)
        expected=null
        if(!valid)localStorage.removeItem(backup)
      }else{
        if(valid&&expected)localStorage.setItem(backup,expected)
        localStorage.setItem(key,payload)
      }
      expected=payload;valid=payload!==null;fallback=null
      return 'ok'
    }catch{return 'unavailable'}
  }
  return {value,recovered:!valid&&value!==undefined,unavailable,watches,changed,write}
}

export function preference(key:string,on?:boolean){
  try{
    if(on!==undefined)localStorage.setItem(key,on?'on':'off')
    return localStorage.getItem(key)!=='off'
  }catch{return on??true}
}
