// Browser implementation of the synthetic fixtures from orders-ai-agent/demo.py.
const runs = {'demo-01':['load_orders'], 'demo-02':[]}
const records = {completed:[[101,102,103],[101,102,104]], shipped:[[101,102],[101,102]]}
function check(field) {
  const [source,warehouse] = records[field]
  const diff = (a,b) => a.filter(id=>!b.includes(id))
  const missing = diff(source,warehouse), extra = diff(warehouse,source)
  const matched = source.length - missing.length
  return field + ': ' + matched + '/' + source.length + ' matched (' +
    Number((100*matched/source.length).toFixed(2)) + '%). Missing: ' + (missing.join(', ')||'none') +
    '. Unexpected: ' + (extra.join(', ')||'none') + '.'
}
function status(id) {
  const failures = runs[id]
  return id + (failures.length ? ' failed at '+failures.join(', ')+'. No error log is available.' : ' succeeded. No failed tasks.')
}
let lastRun='', lastTool='', engine
const $ = selector=>document.querySelector(selector)
const log=$('#log'), form=$('#agent form'), input=$('#agent input'), mode=$('#mode'), load=$('#load')
const help='Ask about demo-01, demo-02 or order completeness on May 1, 2026.'
function answer(question, prediction) {
  const q=question.toLowerCase()
  const ids=[...q.matchAll(/\b(?:demo|run)[ #_-]*(\d+)\b/g)].map(m=>'demo-'+m[1].padStart(2,'0'))
  const dates=q.match(/\d{4}-\d\d-\d\d/g)||[]
  if(ids.some(id=>!Object.hasOwn(runs,id))||dates.some(d=>d!=='2026-05-01')) return help
  if(/\b(trigger|restart|delete|rerun|retry|modify)\b/.test(q)) return 'This demo is read-only. '+help
  const order=q.match(/\b(\d{3})\b/)
  let tool=/missing|unexpected|complet|shipp|match|warehouse|record|discrep|order(?!s? pipeline)|count|data quality/.test(q.replaceAll('load_orders',''))||order?'orders':
    /compar|both|all runs|other run|which run/.test(q)||ids.length>1?'both':
    /fail|task|status|succe|pipeline|run|broke|wrong|error|healthy/.test(q)||ids.length?'run':
    /what about|how about|why|more/.test(q)?lastTool:''
  if (['orders','both','run'].includes(prediction) && !order && ids.length<2) tool=prediction
  if(tool==='orders'){
    lastTool=tool
    if(order){
      const id=Number(order[1])
      return 'May 1, 2026 · Order '+id+'\n'+Object.entries(records).map(([field,[a,b]])=>
        field+': '+(a.includes(id)?b.includes(id)?'matched':'missing from warehouse':b.includes(id)?'unexpected in warehouse':'no record')).join('\n')
    }
    return 'May 1, 2026\n'+check('completed')+'\n'+check('shipped')
  }
  if(tool==='both'||tool==='run'){
    lastTool=tool
    lastRun=tool==='both'||q==='what failed?'?'':ids[0]||lastRun
    return (lastRun?[lastRun]:Object.keys(runs)).map(status).join('\n')
  }
  return help
}
load.onclick=async()=>{
  load.disabled=true
  try {
    const gpu=await navigator.gpu?.requestAdapter()
    if(!gpu?.features.has('shader-f16')) throw Error()
    mode.textContent='Preparing Qwen3… Quick checks remain available.'
    const {CreateMLCEngine}=await import('./engine.js')
    engine=await CreateMLCEngine('Qwen3-1.7B-q4f16_1-MLC',{initProgressCallback:r=>mode.textContent=r.text})
    mode.textContent='Qwen3 ready · Local tool selection with verified sample results.'
    load.hidden=true
    load.closest('details').open=false
  } catch {
    mode.textContent='Qwen3 could not load. Check WebGPU support and connectivity. Quick mode is available.'
    load.disabled=false
  }
}
function show(text,cls=''){
  const row=document.createElement('div')
  row.className=cls
  row.textContent=text
  log.append(row)
  while(log.children.length>16) log.firstChild.remove()
  log.scrollTop=log.scrollHeight
  return row
}
async function ask(question){
  if(!question||input.disabled)return
  show(question,'question')
  input.value=''
  let prediction=''
  if(engine){
    input.disabled=true
    const pending=show('Selecting a check…')
    try{
      const response=await Promise.race([engine.chat.completions.create({
        messages:[{role:'system',content:'Select one tool. Reply with only run (pipeline health or failed tasks), both (compare runs), orders (order reconciliation), or help (unrelated). Previous tool: '+lastTool},
        {role:'user',content:question}],temperature:0,max_tokens:12,extra_body:{enable_thinking:false}
      }), new Promise((_,reject)=>setTimeout(reject,20000))])
      prediction=response.choices[0].message.content.trim().toLowerCase()
    }catch{
      engine.interruptGenerate()
      engine=undefined
      mode.textContent='Switched to quick mode. Reload the page to retry Qwen3.'
    }finally{pending.remove();input.disabled=false}
  }
  show(answer(question,prediction))
}
form.onsubmit=e=>{e.preventDefault();ask(input.value.trim())}
for(const button of document.querySelectorAll('.suggest button')) button.onclick=()=>ask(button.textContent)
