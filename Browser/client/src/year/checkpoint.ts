// Keep the exact value we loaded or wrote. A stale tab can have a higher
// simulation time or revision than the current village, especially after reset.
export function openCheckpoint<T>(key:string,decode:(raw:string)=>T){
  const backup=key+'-old'
  let expected:string|null=null,valid=false,unavailable=false
  let value:T|undefined
  try{
    expected=localStorage.getItem(key)
    if(expected){
      try{value=decode(expected);valid=true}catch{/* Leave the last good backup intact. */}
    }
    if(!valid){
      const old=localStorage.getItem(backup)
      if(old)try{value=decode(old)}catch{/* Both copies unreadable. */}
    }
  }catch{unavailable=true}

  function changed(){
    if(unavailable)return false
    try{return localStorage.getItem(key)!==expected}catch{return false}
  }
  function write(payload:string|null){
    if(unavailable)return 'unavailable'
    try{
      if(localStorage.getItem(key)!==expected)return 'stale'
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
      expected=payload;valid=payload!==null
      return 'ok'
    }catch{return 'unavailable'}
  }
  return {value,recovered:!valid&&value!==undefined,unavailable,changed,write}
}

export function preference(key:string,on?:boolean){
  try{
    if(on!==undefined)localStorage.setItem(key,on?'on':'off')
    return localStorage.getItem(key)!=='off'
  }catch{return on??true}
}
