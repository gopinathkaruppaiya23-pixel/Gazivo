// Takes only what the person asks about: the text they selected, or the page they are on when they choose a page action.
// Nothing is sent anywhere from here. ready.html shows the text first, and the person decides what to do with it.
import {ACTIONS,PAGE} from './actions.js';
const MAX=15000;
const show=(text,action,from='')=>chrome.tabs.create({url:'ready.html#'+encodeURIComponent(JSON.stringify({text:text.slice(0,MAX),action,from,cut:text.length>MAX}))});
// Runs in the page, only after a click or the shortcut. Reads the selection, or the main text if nothing is selected.
function read(whole){const s=String(getSelection()).trim();if(s&&!whole)return{text:s,sel:true};const m=document.querySelector('article,main,[role=main]'),t=(m&&m.innerText.trim().length>400?m:document.body).innerText;return{text:document.title+'\n\n'+t.replace(/\n{3,}/g,'\n\n').trim()}}
async function fromPage(tab,action,whole){let r;try{[{result:r}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:read,args:[whole]})}catch{}
 if(!r?.text?.trim())return show('',action||'ask','blocked');show(r.text,action||(r.sel?'explain':'short'),r.sel?'':'page')}
chrome.runtime.onInstalled.addListener(()=>chrome.contextMenus.removeAll(()=>{
 chrome.contextMenus.create({id:'text',title:'Sapiora',contexts:['selection']});for(const id in ACTIONS)chrome.contextMenus.create({id:'t-'+id,parentId:'text',title:ACTIONS[id][0],contexts:['selection']});
 chrome.contextMenus.create({id:'page',title:'Sapiora: this page',contexts:['page']});for(const id of PAGE)chrome.contextMenus.create({id:'p-'+id,parentId:'page',title:ACTIONS[id][0],contexts:['page']})}));
chrome.contextMenus.onClicked.addListener((i,tab)=>{const[k,id]=String(i.menuItemId).split('-');if(!ACTIONS[id])return;if(k=='p')return fromPage(tab,id,true);const t=(i.selectionText||'').trim();if(t)show(t,id)});
chrome.action.onClicked.addListener(tab=>fromPage(tab,'',false));
chrome.commands.onCommand.addListener((c,tab)=>{if(c=='ask'&&tab)fromPage(tab,'',false)});
chrome.omnibox.setDefaultSuggestion({description:'Ask Sapiora: %s'});
chrome.omnibox.onInputEntered.addListener(t=>show(t,'ask'));
