const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const file=process.env.VIVI_POPUP_PATH||path.join(__dirname,'..','popup.js');
const code=fs.readFileSync(file,'utf8');
const start=code.indexOf('async function pendingPilotItems');
const end=code.indexOf('// Manter o fluxo manual',start);
const candidates=[
 {id:1,shopId:'10',itemId:'20',title:'A'},
 {id:2,shopId:'10',itemId:'20',title:'A duplicate'},
 {id:3,shopId:'10',itemId:'21',title:'B'},
 {id:4,shopId:'10',itemId:'invalid',title:'Invalid'}
];
function harness(error){
 const els={};
 const el=id=>els[id]??=( {textContent:'',checked:true,addEventListener(name,fn){this.click=fn}} );
 let sent;
 const context={el, VIVI_AUTO_ORIGINS:[],setInterval(fn){context.poll=fn},
  fetch:async()=>({ok:true,json:async()=>({candidates})}),
  chrome:{tabs:{query:async()=>[{id:1,url:'https://ofertas-da-vivi.vercel.app/adm'}]},
    permissions:{request:async()=>true},
    scripting:{executeScript:async ({func,args})=>[{result:await func(...args)}]},
    runtime:{sendMessage:async(m)=>{
     if(m.type==='viviBatchStart'){sent=m;return error?{ok:false,error}:{ok:true,count:m.items.length}}
     return {ok:true,info:null};
    }}
  }};
 vm.createContext(context);
 vm.runInContext(code.slice(start,end),context);
 return {context,els,run:()=>el('batchRun').click(),sent:()=>sent,poll:()=>context.poll()};
}
test('fila elimina pares Shopee duplicados e IDs inválidos',async()=>{
 const h=harness();
 const plan=await h.context.pendingPilotItems(true);
 assert.equal(plan.items.length,2);
 assert.equal(plan.items[0].itemId,'20');
 assert.equal(plan.items[1].itemId,'21');
 await h.run();
 assert.equal(h.sent().items.length,2);
});
test('erro de início não desaparece quando o status é atualizado',async()=>{
 const h=harness('Lista inválida');
 await h.run();
 assert.equal(h.els.batchState.textContent,'Lista inválida');
 await h.poll();
 assert.equal(h.els.batchState.textContent,'Lista inválida');
});
