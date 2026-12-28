// The local checkpoint is authoritative. Only its latest revision needs to
// reach the laptop. Restoring it is enough to resume an interrupted upload.
export function reviewMirror(id:string,changed:()=>void){
  const url='/api/year/'+id
  let latest:Blob|undefined,active=false,stopped=false
  let timer:number|undefined,retry=2000
  let status=''

  function schedule(delay:number){
    if(!latest||active||stopped||timer!==undefined||document.hidden||!navigator.onLine)return
    timer=window.setTimeout(send,delay)
  }
  async function send(){
    timer=undefined
    if(!latest||stopped||document.hidden||!navigator.onLine)return
    const data=latest
    active=true
    const controller=new AbortController()
    const timeout=window.setTimeout(()=>controller.abort(),12000)
    let result=0
    try{
      const response=await fetch(url,{method:'POST',body:data,keepalive:true,signal:controller.signal})
      result=response.status
    }catch{/* Network unavailable. Keep the newest snapshot for retry. */}
    clearTimeout(timeout)
    active=false
    if(stopped)return
    if(result===409&&latest===data){
      // An older recovery or a competing revision. Retrying the identical
      // snapshot cannot help. Leave the village intact for the next save.
      latest=undefined
      status='Review differs'
      changed()
    }else if(result===204){
      retry=2000
      if(latest===data){
        latest=undefined
        status='Review synced'
        changed()
      }else schedule(160)
    }else{
      schedule(retry)
      retry=Math.min(60000,retry*2)
    }
  }
  function queue(payload:string,leaving=false){
    if(stopped)return
    const data=new Blob([payload],{type:'application/json'})
    latest=data.size<=31000?data:undefined
    status=latest?'Review pending':'Review too large'
    changed()
    if(leaving&&latest&&navigator.onLine){
      // A successful beacon only means queued. Verify again on return.
      try{if(navigator.sendBeacon?.(url,latest))return}catch{/* Try keepalive below. */}
      // A previous fetch may still be in flight. The laptop orders revisions.
      void fetch(url,{method:'POST',body:latest,keepalive:true}).catch(()=>{})
    }else schedule(160)
  }
  function resume(){
    clearTimeout(timer)
    timer=undefined
    schedule(160)
  }
  function stop(){
    stopped=true
    clearTimeout(timer)
    latest=undefined
  }
  return {queue,resume,stop,get status(){return status}}
}
