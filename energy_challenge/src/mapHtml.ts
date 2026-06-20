import { bandColor } from './theme'

export function mapTileUrl(isDark: boolean): string {
  return isDark
    ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
    : 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png'
}

export function mapHead(opts: {
  bg: string
  text: string
  muted: string
  accent: string
  isDark: boolean
  extraCss?: string
}): string {
  const { bg, text, muted, accent, isDark, extraCss = '' } = opts
  return `<!DOCTYPE html><html><head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<style>
  *{box-sizing:border-box;}
  html,body{width:100%;height:100%;margin:0;padding:0;overflow:hidden;background:${bg};}
  body{position:relative;font-family:-apple-system,system-ui,sans-serif;}
  #map{position:absolute;inset:0;z-index:1;}
  .leaflet-container{background:${bg};font-family:inherit;}
  .leaflet-div-icon{background:transparent!important;border:none!important;box-shadow:none!important;}
  .leaflet-marker-icon{background:transparent!important;border:none!important;}
  .leaflet-popup-content-wrapper{
    border-radius:16px;
    background:${isDark ? 'rgba(20,28,24,0.97)' : 'rgba(255,255,255,0.98)'};
    box-shadow:0 12px 40px rgba(0,0,0,${isDark ? '0.45' : '0.14'});
    border:1px solid ${isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)'};
  }
  .leaflet-popup-content{margin:12px 14px;font-size:13px;color:${text};min-width:150px;line-height:1.45;}
  .leaflet-popup-content b{font-size:14px;display:block;margin-bottom:3px;}
  .vg-meta{color:${muted};font-size:11px;margin:3px 0 7px;}
  .vg-risk{display:inline-block;padding:4px 10px;border-radius:999px;color:#fff;font-weight:800;font-size:10px;}
  .vg-cta{display:block;margin-top:9px;padding:8px 0;text-align:center;background:${accent};color:#fff;border-radius:10px;font-weight:700;font-size:11px;text-decoration:none;}
  .vg-legend{
    position:absolute;bottom:12px;left:12px;z-index:500;
    background:${isDark ? 'rgba(16,22,20,0.93)' : 'rgba(255,255,255,0.95)'};
    border-radius:12px;padding:8px 10px;display:flex;gap:8px;pointer-events:none;
    box-shadow:0 6px 20px rgba(0,0,0,0.16);border:1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'};
  }
  .vg-leg{display:flex;align-items:center;gap:4px;font-size:9px;font-weight:700;color:${muted};}
  .vg-leg i{width:9px;height:9px;border-radius:50%;display:inline-block;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,0.2);}
  .vg-stop-label{
    background:transparent!important;border:none!important;box-shadow:none!important;
    color:#fff!important;font-weight:800!important;font-size:12px!important;
    margin:0!important;padding:0!important;line-height:1!important;
  }
  .vg-stop-label:before,.vg-stop-label:after{display:none!important;}
  .vg-badge{
    position:absolute;top:12px;left:12px;z-index:500;pointer-events:none;
    background:${isDark ? 'rgba(16,22,20,0.93)' : 'rgba(255,255,255,0.95)'};
    border-radius:10px;padding:7px 11px;font-size:10px;font-weight:800;color:${accent};
    box-shadow:0 4px 16px rgba(0,0,0,0.14);border:1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'};
  }
  ${extraCss}
</style></head><body>`
}

export function mapLegendHtml(): string {
  return `<div class="vg-legend">
  <span class="vg-leg"><i style="background:${bandColor.critical}"></i>Crit</span>
  <span class="vg-leg"><i style="background:${bandColor.high}"></i>High</span>
  <span class="vg-leg"><i style="background:${bandColor.medium}"></i>Med</span>
  <span class="vg-leg"><i style="background:${bandColor.low}"></i>Low</span>
</div>`
}

export function mapScriptTail(): string {
  return `
<script>
  window.__vgInvalidate = function(){
    if(!window.__vgMap) return;
    setTimeout(function(){ window.__vgMap.invalidateSize(true); }, 60);
    setTimeout(function(){ window.__vgMap.invalidateSize(true); }, 280);
  };
  window.__vgReady = function(){
    window.__vgInvalidate();
    if(window.ReactNativeWebView){
      window.ReactNativeWebView.postMessage(JSON.stringify({type:'ready'}));
    }
  };
  window.__vgPick = function(id){
    if(window.ReactNativeWebView){
      window.ReactNativeWebView.postMessage(JSON.stringify({type:'select', id:id}));
    }
    return false;
  };
</script></body></html>`
}

export function escJs(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')
}
