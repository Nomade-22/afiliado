'use client';
import {useEffect,useRef,useState} from 'react';
import {usePathname} from 'next/navigation';
import {CONSENT_KEY,isPublicAnalyticsPath,startAnalytics,stopAnalytics,trackEvent,classifyLink} from '../lib/analytics.mjs';

export default function AnalyticsConsent(){
 const path=usePathname();
 const publicPage=isPublicAnalyticsPath(path);
 const [choice,setChoice]=useState(null);
 const [ready,setReady]=useState(false);
 const [open,setOpen]=useState(false);
 const lastView=useRef(null);
 useEffect(()=>{
  try{
   const stored=localStorage.getItem(CONSENT_KEY);
   if(stored==='accepted'||stored==='declined')setChoice(stored);
  }catch{}
  setReady(true);
 },[]);
 useEffect(()=>{
  if(!ready)return;
  if(!publicPage||choice!=='accepted'){
   stopAnalytics();lastView.current=null;return;
  }
  startAnalytics();
  if(lastView.current===path)return;
  lastView.current=path;
  const product=document.querySelector('[data-analytics-product]');
  if(product?.dataset.analyticsProduct)trackEvent('view_item',{items:[{item_id:product.dataset.analyticsProduct}]});
  const list=document.querySelector('[data-analytics-catalog]');
  if(list){
   const items=Array.from(list.querySelectorAll('[data-analytics-item]')).slice(0,20).map(el=>({item_id:el.dataset.analyticsItem}));
   if(items.length)trackEvent('view_item_list',{item_list_id:'catalog',item_list_name:'Ofertas da Vivi',result_count:Number(list.dataset.analyticsCatalog)||0,items});
  }
 },[ready,choice,publicPage,path]);
 useEffect(()=>{
  if(!publicPage||choice!=='accepted')return;
  function click(e){
   if(!e.isTrusted||e.defaultPrevented||(e.type==='auxclick'&&e.button!==1))return;
   const anchor=e.target instanceof Element?e.target.closest('a[href]'):null;
   if(!anchor)return;
   let cls=anchor.className||'';
   if(anchor.closest('.vivi-slide-type-flash'))cls+=' flash';
   const event=classifyLink(anchor.href,String(cls),window.location.origin);
   if(event)trackEvent(event.name,event.params);
  }
  window.addEventListener('click',click);
  window.addEventListener('auxclick',click);
  return ()=>{window.removeEventListener('click',click);window.removeEventListener('auxclick',click)};
 },[publicPage,choice]);
 function choose(value){
  try{localStorage.setItem(CONSENT_KEY,value)}catch{}
  if(value==='declined')stopAnalytics({clearCookies:true});
  setChoice(value);setOpen(false);
 }
 if(!ready||!publicPage)return null;
 const show=choice===null||open;
 return <aside className="vivi-analytics-consent" aria-label="Preferências de cookies">
  {show?<div className="vivi-analytics-panel" role="region" aria-label="Cookies de análise">
   <strong>Cookies de análise</strong>
   <p>Com sua permissão, usamos o Google Analytics para entender visitas e melhorar nossas ofertas. Você pode recusar sem perder nenhuma função do site.</p>
   <a href="/privacidade">Política de privacidade</a>
   <div className="vivi-analytics-actions">
    <button type="button" onClick={()=>choose('declined')}>Recusar</button>
    <button type="button" onClick={()=>choose('accepted')}>Aceitar análise</button>
   </div>
  </div>:<button type="button" className="vivi-analytics-preferences" onClick={()=>setOpen(true)}>Cookies</button>}
 </aside>;
}
