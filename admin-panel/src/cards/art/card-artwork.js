/* Artwork only: shared by preview, exports and server-generated verification backs. */
import { palettes, icons } from './card-palettes.js';
import { xml, teamIndex, paletteFor, iconSvg } from './team.js';

export { xml, teamIndex, paletteFor, iconSvg };
import { artAssets } from './card-art-assets.js';
import { eighthArtwork } from './eighth-artwork.js';
import { socialBottomRibbonImage } from './social-bottom-ribbon.js';
import { wideLayoutSvg } from './wide-layout.js';
import { szabistBackLogo } from './partner-logo.js';

export const PORTRAIT_SCALE = 1080 / 638;
export const PORTRAIT_GAP = 1700 / PORTRAIT_SCALE - 982;
const image = (uri,x,y,w,h,extra='') => '<image href="'+uri+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" preserveAspectRatio="xMidYMid meet" '+extra+'/>';
export function buildingArtwork(ink='#ffffff') {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="335" height="133" viewBox="0 0 335 133"><defs><mask id="lines">'+image(artAssets.building,0,0,335,133)+'</mask></defs><rect width="335" height="133" fill="'+ink+'" mask="url(#lines)"/></svg>';
}
export function wideDecoration(team, theme) {
  return wideLayoutSvg(paletteFor(team,'dark'));
}
export function portraitGeometry(team) {
  const g = artAssets.geometry[teamIndex(team)], s=PORTRAIT_SCALE, gap=PORTRAIT_GAP;
  if(teamIndex(team)===7) return {photo:[164*s,255*s,308*s,314*s],name:[319*s,630*s],role:[319*s,760*s],qr:[540,759]};
  return {photo:[g.photo[0]*s,(g.photo[1]+gap)*s,(g.photo[2]-g.photo[0])*s,(g.photo[3]-g.photo[1])*s],name:[g.nameC[0]*s,(g.nameC[1]+gap)*s],role:[g.roleC[0]*s,(g.roleC[1]+gap)*s],qr:[(g.qr[0]+g.qr[2])/2*s,((g.qr[1]+g.qr[3])/2+gap)*s]};
}
function sourceArtwork(uri,side,index) {
  // Insert height only in the plain gradient between header and photo; content stays proportional.
  const gap=PORTRAIT_GAP, cut=side==='back'?(index===7?340:245):210;
  // Restore the plain background over the old baked logo, sampling a clean strip above it.
  const partner=side==='back'?'<svg x="72" y="758" width="220" height="94" viewBox="72 754 220 1" preserveAspectRatio="none">'+image(uri,0,0,638,982)+'</svg>'+szabistBackLogo(74,765,216,84):'';
  // AWS SBG SZABIST site: stretch a 28-unit band of plain background (not a single pixel row, which left streaks and a
  // hairline), and overlap the pieces by half a unit so no seam shows between them.
  const band=14, o=.5;
  // Technical's supplied bitmap omits the right-hand diagonal present on the other fronts.
  // Keep this addition outside its existing photo frame and cyan border.
  const technicalRibbon=side==='front'&&index===0?'<defs><linearGradient id="technical-right-ribbon" gradientUnits="userSpaceOnUse" x1="510" y1="474" x2="638" y2="325"><stop stop-color="#0054db"/><stop offset=".48" stop-color="#009fff"/><stop offset="1" stop-color="#00f4f4"/></linearGradient><linearGradient id="technical-right-ribbon-shadow" gradientUnits="userSpaceOnUse" x1="510" y1="555" x2="638" y2="405"><stop stop-color="#002c74" stop-opacity="0"/><stop offset="1" stop-color="#0077ea"/></linearGradient><clipPath id="technical-right-edge"><rect x="510" y="270" width="128" height="340"/></clipPath></defs><g clip-path="url(#technical-right-edge)"><path d="M638 275L492 421V510L638 364Z" fill="url(#technical-right-ribbon)"/><path d="M638 364L492 510V595L638 449Z" fill="url(#technical-right-ribbon-shadow)"/></g>':'';
  // AWS SBG Card Studio (Dec 2026): the front's baked header is replaced by a smaller, lower live header, drawn last.
  const header=side==='front'?'<svg width="638" height="210" viewBox="0 209 638 1" preserveAspectRatio="none">'+image(uri,0,0,638,982)+'</svg><g transform="translate(0 19)">'+image(artAssets.shield,84,62,124,137)+'<path d="M237 76V180" stroke="#f8f8fc" stroke-width="3" stroke-linecap="round"/><g font-family="Arial,sans-serif" font-size="26" font-weight="600" fill="#f8f8fc"><text x="258" y="99">AWS Skill Builder</text><text x="258" y="131">Student Ambassadors</text><text x="258" y="169" font-weight="700" fill="'+palettes[index].head+'">SZABIST ISLAMABAD</text></g></g>':'';
  return '<defs><clipPath id="top"><rect width="638" height="'+(cut-band+o)+'"/></clipPath><clipPath id="bottom"><rect y="'+(cut+band-o)+'" width="638" height="'+(982-cut-band+o)+'"/></clipPath></defs>'+(side==='front'?'':image(uri,0,0,638,982,'clip-path="url(#top)"'))+'<svg y="'+(cut-band)+'" width="638" height="'+(band*2+gap)+'" viewBox="0 '+(cut-band)+' 638 '+(band*2)+'" preserveAspectRatio="none">'+image(uri,0,0,638,982)+'</svg><g transform="translate(0 '+gap+')">'+image(uri,0,0,638,982,'clip-path="url(#bottom)"')+technicalRibbon+partner+'</g>'+(side==='front'?header:'');
}
function livePill(p, y) {
  // Fully cover the original baked pill, including its label. Reuse supplied SVG team icons.
  return '<rect x="125" y="'+y+'" width="392" height="63" rx="31.5" fill="'+p.base+'"/><rect x="135" y="'+(y+4)+'" width="365" height="55" rx="27.5" fill="url(#pill)" stroke="'+(p.text)+'" stroke-width="2"/><svg x="151" y="'+(y+15)+'" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="'+p.text+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+icons[p.icon[0]].replace(/#fff/g,p.text)+'</svg>';
}
function socialBottomRibbon() {
  // Reuse the actual purple ribbon from the supplied Events & Operations front.
  return image(socialBottomRibbonImage,0,954+PORTRAIT_GAP,638,28);
}
function lightArtwork(p,side) {
  const g=artAssets.geometry[p.index], gap=PORTRAIT_GAP;
  const lightBase='<defs><linearGradient id="paper" x2="1" y2="1"><stop stop-color="#ffffff"/><stop offset="1" stop-color="'+p.pale+'"/></linearGradient><linearGradient id="ribbon"><stop stop-color="'+p.ink+'"/><stop offset="1" stop-color="'+p.accent+'"/></linearGradient><mask id="building">'+image(artAssets.building,157,820+gap,340,135)+'</mask></defs><rect width="638" height="1005" fill="url(#paper)"/><g fill="none" stroke="url(#ribbon)"><path d="M425 -10Q560 35 650 160" stroke-width="22"/><path d="M-20 889Q200 1000 390 948T670 940" stroke-width="15"/><path d="M-20 930Q210 1020 430 980T660 980" stroke-width="5"/></g>';
  if(side==='back') {
    const center=portraitGeometry(p.name).qr.map(v=>v/PORTRAIT_SCALE), x=center[0]-172,y=center[1]-163;
    const lineY=p.index===7?830:720, panelY=p.index===7?845:777, sourceY=p.index===7?790:745;
    return lightBase+'<text x="319" y="140" text-anchor="middle" font-family="Georgia,serif" font-size="70" fill="'+p.text+'">AWS SBG</text><text x="319" y="200" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" font-weight="700" letter-spacing="4" fill="'+p.ink+'">SZABIST ISLAMABAD</text><path d="M'+(x+55)+' '+y+'H'+(x+20)+'Q'+x+' '+y+' '+x+' '+(y+20)+'V'+(y+50)+'M'+(x+289)+' '+y+'H'+(x+324)+'Q'+(x+344)+' '+y+' '+(x+344)+' '+(y+20)+'V'+(y+50)+'M'+x+' '+(y+270)+'V'+(y+305)+'Q'+x+' '+(y+325)+' '+(x+20)+' '+(y+325)+'H'+(x+55)+'M'+(x+344)+' '+(y+270)+'V'+(y+305)+'Q'+(x+344)+' '+(y+325)+' '+(x+324)+' '+(y+325)+'H'+(x+289)+'" fill="none" stroke="url(#ribbon)" stroke-width="10" stroke-linecap="round"/><text x="319" y="'+(y+375)+'" text-anchor="middle" font-family="Arial,sans-serif" font-size="36" font-weight="700" fill="'+p.text+'">Scan to Verify</text><path d="M40 '+lineY+'H598" stroke="'+p.ink+'"/><rect x="65" y="'+panelY+'" width="510" height="105" rx="18" fill="#061c36"/><svg x="65" y="'+panelY+'" width="510" height="105" viewBox="65 '+sourceY+' 510 105">'+image(artAssets.back[p.index],0,0,638,982)+'</svg>';
  }
  const sideIcons='<defs><filter id="whiteIcons" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="discrete" tableValues="0 0 0 0 1"/><feFuncG type="discrete" tableValues="0 0 0 0 1"/><feFuncB type="discrete" tableValues="0 0 0 0 1"/></feComponentTransfer></filter><mask id="sideIcons">'+image(artAssets.front[p.index],0,gap,638,982,'filter="url(#whiteIcons)"')+'</mask><clipPath id="iconWindows"><rect x="55" y="'+(708+gap)+'" width="65" height="65"/><rect x="522" y="'+(708+gap)+'" width="65" height="65"/></clipPath></defs><rect width="638" height="1005" fill="'+p.ink+'" mask="url(#sideIcons)" clip-path="url(#iconWindows)"/>';
  return lightBase+'<g stroke="url(#ribbon)" stroke-width="5"><path d="M0 415L75 320M0 445L75 350M0 475L75 380M0 505L75 410"/><path d="M-10 850L110 730M480 450L650 285" stroke-width="30"/></g>'+image(artAssets.shield,60,35,146,161)+'<path d="M244 65V170" stroke="'+p.ink+'" stroke-width="3"/><g font-family="Arial,sans-serif" fill="'+p.text+'"><text x="267" y="89" font-size="30">AWS Skill Builder</text><text x="267" y="125" font-size="30">Student Ambassadors</text><text x="267" y="165" font-size="28" font-weight="700" fill="'+p.ink+'">SZABIST ISLAMABAD</text></g><rect x="'+(g.photo[0]-7)+'" y="'+(g.photo[1]+gap-7)+'" width="'+(g.photo[2]-g.photo[0]+14)+'" height="'+(g.photo[3]-g.photo[1]+14)+'" rx="58" fill="'+p.pale+'" stroke="'+p.ink+'" stroke-width="5"/><path d="M84 '+(620+gap)+'H608Q617 '+(620+gap)+' 610 '+(630+gap)+'L570 '+(692+gap)+'Q567 '+(699+gap)+' 555 '+(699+gap)+'H38Q28 '+(699+gap)+' 35 '+(688+gap)+'L75 '+(628+gap)+'Z" fill="#ffffff" stroke="'+p.ink+'" stroke-opacity=".2"/><rect x="155" y="'+(820+gap)+'" width="345" height="140" mask="url(#building)" fill="'+p.ink+'"/>'+sideIcons;
}
export function portraitArtwork(team, theme='dark', side='front') {
  const p=paletteFor(team,theme), h=1700/PORTRAIT_SCALE;
  if(p.index===7) return eighthArtwork({shield:artAssets.shield,building:artAssets.building,partners:artAssets.back[0],back:side==='back',height:h});
  return '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1700" viewBox="0 0 638 '+h+'"><defs><linearGradient id="pill"><stop stop-color="'+(theme==='light'?p.pale:p.pillA)+'"/><stop offset="1" stop-color="'+(theme==='light'?'#ffffff':p.pillB)+'"/></linearGradient></defs>'+(theme==='light'?lightArtwork(p,side):sourceArtwork(artAssets[side][p.index],side,p.index))+(side==='front'&&p.index===4&&theme!=='light'?socialBottomRibbon():'')+(side==='front'?livePill(p,705+PORTRAIT_GAP):'')+'</svg>';
}
