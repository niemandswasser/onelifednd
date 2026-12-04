(() => {
  'use strict';
  const key = 'faerun-appearance-v1';
  // Surface, ink, accent and the three semantic colors for each palette.
  const palettes = [
    { id:'faerun', name:'Фаэрун', dark:['#111612','#e7e6d9','#c9ae7b','#a4bc98','#d28c83','#a795b4'], light:['#f5f0e2','#29291f','#765521','#356436','#9c3838','#644e83'] },
    { id:'raycast', name:'Raycast', dark:['#101010','#fefefe','#ff6363','#59d499','#ff6363','#ad7bf9'], light:['#fff4f3','#2c2020','#a32f35','#226749','#a32f35','#6944a3'] },
    { id:'ayu', name:'Ayu', dark:['#10141c','#bfbdb6','#e6b450','#70bf56','#f26d78','#ad7bf9'], light:['#fff6e8','#342e27','#805607','#42651b','#a2324a','#68429d'] },
    { id:'dracula', name:'Dracula', dark:['#282a36','#f8f8f2','#ff79c6','#50fa7b','#ff5555','#ad7bf9'], light:['#faf2fb','#30263a','#8d2c68','#2d6c3e','#a2293d','#6741a0'] },
    { id:'linear', name:'Linear', dark:['#0f0f11','#e3e4e6','#606acc','#69c967','#ff7e78','#ad7bf9'], light:['#f2f3fc','#292939','#4146a4','#396732','#a23742','#6445a0'] },
    { id:'oscurange', name:'Oscurange', dark:['#0b0b0f','#e6e6e6','#f9b98c','#40c977','#fa423e','#ad7bf9'], light:['#fff4ea','#35251f','#934217','#296440','#ad302c','#67439b'] },
    { id:'rose-pine', name:'Rosé Pine', dark:['#232136','#e0def4','#ea9a97','#9ccfd8','#908caa','#ad7bf9'], light:['#faf4ed','#343047','#984e57','#286378','#6c526c','#63489e'] }
  ];
  const tones = { dark:'Тёмная', light:'Светлая' };
  const defaultSetting = { palette:'faerun', tone:'dark' };
  const root = document.documentElement;
  const colorMeta = document.querySelector('meta[name="theme-color"]');

  function normalize(value) {
    return {
      palette:palettes.some(palette=>palette.id===value?.palette)?value.palette:defaultSetting.palette,
      tone:Object.hasOwn(tones,value?.tone)?value.tone:defaultSetting.tone
    };
  }
  function load() {
    try { return normalize(JSON.parse(localStorage.getItem(key))); }
    catch { return {...defaultSetting}; }
  }
  let setting = load();

  function paletteFor(id) {
    return palettes.find(palette=>palette.id===id);
  }
  function accentInk(hex) {
    const [r,g,b] = hex.slice(1).match(/.{2}/g).map(channel=>{
      const value = Number.parseInt(channel,16)/255;
      return value<=.04045?value/12.92:((value+.055)/1.055)**2.4;
    });
    const luminance = .2126*r+.7152*g+.0722*b;
    return luminance>.179?'#000000':'#ffffff';
  }
  function apply() {
    const [surface,ink,accent,positive,negative,skill] = paletteFor(setting.palette)[setting.tone];
    root.dataset.palette = setting.palette;
    root.dataset.tone = setting.tone;
    const foreground = accentInk(accent);
    root.dataset.accentInk = foreground==='#ffffff'?'light':'dark';
    const roles = {'--bg':surface,'--ink':ink,'--accent':accent,'--on-accent':foreground,
      '--positive-color':positive,'--negative-color':negative,'--skill-color':skill};
    for (const [role,color] of Object.entries(roles)) root.style.setProperty(role,color);
    if(colorMeta)colorMeta.content=surface;
  }
  function set(keyName,value) {
    if(keyName!=='tone'&&keyName!=='palette')return;
    setting=normalize({...setting,[keyName]:value});
    apply();
    try { localStorage.setItem(key,JSON.stringify(setting)); } catch {}
  }
  function swatch(palette) {
    const [surface,ink,accent] = palette[setting.tone];
    return `<span class="palette-sample" aria-hidden="true" style="--sample-bg:${surface};--sample-ink:${ink};--sample-accent:${accent}"><i></i><i></i><i></i></span>`;
  }
  function panel() {
    return `<div class="appearance-settings"><h2>Настройки оформления</h2>
      <fieldset><legend>Тема</legend><div class="tone-options">
        ${Object.entries(tones).map(([id,name])=>`<label class="theme-option"><input type="radio" name="tone" value="${id}" ${setting.tone===id?'checked':''}><span>${name}</span></label>`).join('')}
      </div></fieldset>
      <fieldset><legend>Цветовая схема</legend><div class="palette-options">
        ${palettes.map(palette=>`<label class="theme-option palette-option"><input type="radio" name="palette" value="${palette.id}" ${setting.palette===palette.id?'checked':''}>${swatch(palette)}<span>${palette.name}</span></label>`).join('')}
      </div></fieldset>
    </div>`;
  }
  function bind(panel) {
    panel.addEventListener('change',event=>{
      const input=event.target;
      if(!input.matches('input[type="radio"]'))return;
      set(input.name,input.value);
      if(input.name==='tone'){
        for(const label of panel.querySelectorAll('.palette-option')){
          const palette=paletteFor(label.querySelector('input').value);
          label.querySelector('.palette-sample').outerHTML=swatch(palette);
        }
      }
    });
  }

  apply();
  window.FateTheme = {panel,bind};
})();
