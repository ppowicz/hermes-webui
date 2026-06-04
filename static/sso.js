(function(){
  const state={status:null,launcherOpen:false,userOpen:false};
  const escLocal=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function initials(user){
    const raw=(user&&(user.name||user.username||user.email))||'U';
    const parts=String(raw).trim().split(/\s+/).filter(Boolean);
    if(parts.length>=2)return (parts[0][0]+parts[1][0]).toUpperCase();
    return String(raw).trim().slice(0,2).toUpperCase()||'U';
  }
  function hostLabel(url){
    try{return new URL(url).hostname.replace(/^www\./,'');}catch(_){return url;}
  }
  function closeMenus(){
    state.launcherOpen=false;state.userOpen=false;
    document.getElementById('ssoAppLauncherMenu')?.setAttribute('hidden','');
    document.getElementById('ssoUserMenu')?.setAttribute('hidden','');
    document.getElementById('ssoAppLauncherBtn')?.setAttribute('aria-expanded','false');
    document.getElementById('ssoUserBtn')?.setAttribute('aria-expanded','false');
  }
  function renderLauncherLinks(links){
    const menu=document.getElementById('ssoAppLauncherMenu');
    if(!menu)return;
    const safeLinks=Array.isArray(links)?links:[];
    menu.innerHTML=safeLinks.length?safeLinks.map(link=>`<a class="sso-app-link" href="${escLocal(link.url)}" target="_blank" rel="noopener noreferrer"><span class="sso-app-link-icon" aria-hidden="true">${escLocal(String(link.label||'?').trim().slice(0,1).toUpperCase()||'?')}</span><span class="sso-app-link-text"><strong>${escLocal(link.label||hostLabel(link.url||''))}</strong><small>${escLocal(link.description||hostLabel(link.url||''))}</small></span></a>`).join(''):'<div class="sso-menu-empty">No services configured</div>';
  }
  function renderStatus(status){
    state.status=status||{};
    const dock=document.getElementById('ssoDock');
    const userBtn=document.getElementById('ssoUserBtn');
    const userMenu=document.getElementById('ssoUserMenu');
    if(!dock||!userBtn||!userMenu)return;
    const enabled=!!state.status.auth_enabled;
    const user=state.status.user||null;
    dock.hidden=!enabled;
    if(!enabled)return;
    renderLauncherLinks(state.status.app_launcher_links||[]);
    const label=(user&&(user.name||user.username||user.email))||(state.status.logged_in?'Signed in':'Not signed in');
    userBtn.innerHTML=`<span class="sso-avatar" aria-hidden="true">${escLocal(user?initials(user):'?')}</span><span class="sso-user-label">${escLocal(label)}</span>`;
    userBtn.title=label;
    const detail=user?`<div class="sso-user-card"><strong>${escLocal(user.name||user.username||user.email)}</strong>${user.email?`<small>${escLocal(user.email)}</small>`:''}${user.auth_source?`<small>${escLocal(user.auth_source)}</small>`:''}</div>`:'<div class="sso-user-card"><strong>Not signed in</strong></div>';
    const logoutLabel=state.status.logout_url?'Sign out everywhere':'Sign out';
    userMenu.innerHTML=`${detail}<button type="button" class="sso-menu-action" onclick="ssoSignOut()">${logoutLabel}</button>`;
  }
  async function loadStatus(){
    try{
      const status=await api('/api/auth/status',{timeoutMs:10000,timeoutToast:false});
      renderStatus(status);
    }catch(e){console.warn('[sso] auth status failed',e);}
  }
  window.toggleSsoAppLauncher=function(ev){
    if(ev)ev.stopPropagation();
    const menu=document.getElementById('ssoAppLauncherMenu');
    const btn=document.getElementById('ssoAppLauncherBtn');
    if(!menu||!btn)return;
    state.launcherOpen=!state.launcherOpen;state.userOpen=false;
    menu.hidden=!state.launcherOpen;
    document.getElementById('ssoUserMenu')?.setAttribute('hidden','');
    btn.setAttribute('aria-expanded',state.launcherOpen?'true':'false');
    document.getElementById('ssoUserBtn')?.setAttribute('aria-expanded','false');
  };
  window.toggleSsoUserMenu=function(ev){
    if(ev)ev.stopPropagation();
    const menu=document.getElementById('ssoUserMenu');
    const btn=document.getElementById('ssoUserBtn');
    if(!menu||!btn)return;
    state.userOpen=!state.userOpen;state.launcherOpen=false;
    menu.hidden=!state.userOpen;
    document.getElementById('ssoAppLauncherMenu')?.setAttribute('hidden','');
    btn.setAttribute('aria-expanded',state.userOpen?'true':'false');
    document.getElementById('ssoAppLauncherBtn')?.setAttribute('aria-expanded','false');
  };
  window.ssoSignOut=async function(){
    const fallback=state.status&&state.status.logout_url;
    try{
      const res=await api('/api/auth/logout',{method:'POST',body:JSON.stringify({}),timeoutMs:10000,timeoutToast:false});
      const target=(res&&res.logout_url)||fallback;
      if(target){window.location.href=target;return;}
    }catch(e){if(fallback){window.location.href=fallback;return;}throw e;}
    window.location.href='login';
  };
  document.addEventListener('click',closeMenus);
  document.addEventListener('keydown',ev=>{if(ev.key==='Escape')closeMenus();});
  window.addEventListener('DOMContentLoaded',loadStatus);
})();
