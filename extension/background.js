// Opens Sapiora with the chosen text. Nothing is sent until the person presses Send there.
// With your own site, the text goes straight into the message box, after the # in the address, which browsers never send to the server.
// Without one, ready.html lets the person copy it and paste it into Sapiora.
import {SITE,IN_CLAUDE} from './config.js';
const ASK={
 explain:['Explain this simply','Explain this in simple words:'],
 short:['Summarise this','Summarise this in a few short points:'],
 reply:['Write a reply to this','Write a polite, short reply to this message. Ask me first if you need a fact you do not have:'],
 translate:['Translate this','Translate this. Ask me which language if it is not clear:'],
 ask:['Ask something else about this','']};
const open=t=>chrome.tabs.create({url:SITE?SITE+'/app'+(t?'#ask='+encodeURIComponent(t):''):t?'ready.html#'+encodeURIComponent(t):IN_CLAUDE});
chrome.runtime.onInstalled.addListener(()=>chrome.contextMenus.removeAll(()=>{chrome.contextMenus.create({id:'sapiora',title:'Sapiora',contexts:['selection']});for(const[id,[title]]of Object.entries(ASK))chrome.contextMenus.create({id,parentId:'sapiora',title,contexts:['selection']})}));
chrome.contextMenus.onClicked.addListener(i=>{const a=ASK[i.menuItemId],text=(i.selectionText||'').trim().slice(0,15000);if(a&&text)open(a[1]?`${a[1]}\n\n"""\n${text}\n"""`:`\n\n"""\n${text}\n"""`)});
chrome.action.onClicked.addListener(()=>open());
chrome.omnibox.setDefaultSuggestion({description:'Ask Sapiora: %s'});
chrome.omnibox.onInputEntered.addListener(t=>open(t));
