(()=>{'use strict';
const jump=(name)=>{
 if(name==='home'){document.getElementById('readmap-hero')?.scrollIntoView({behavior:'smooth',block:'start'});return}
 const tab=document.querySelector(`.app-tabs [data-tab="${name}"]`);if(!tab)return;tab.click();setTimeout(()=>tab.closest('.app-tabs')?.scrollIntoView({behavior:'smooth',block:'start'}),40)
};
document.addEventListener('click',event=>{const control=event.target.closest?.('[data-account-jump]');if(!control)return;event.preventDefault();jump(control.dataset.accountJump)});
document.querySelectorAll('.app-tabs [data-tab]').forEach(tab=>tab.addEventListener('click',()=>{document.querySelectorAll('.account-bar-nav [data-account-jump]').forEach(x=>x.classList.remove('is-current'))}));
window.addEventListener('readmap:ready',()=>document.body.classList.add('awardee-account-ready'),{passive:true});
})();
