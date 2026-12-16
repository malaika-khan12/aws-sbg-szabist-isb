/* Team designs: which of the eight palettes a team uses, its colours and its icons. Shared by both card layouts. */
import { palettes, icons } from './card-palettes.js';

export const xml = value => String(value ?? '').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const normalized = value => String(value || '').toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]/g,'').replace(/operations/g,'operation').replace(/team$/,'');
export function teamIndex(value) {
  const name = normalized(value);
  const aliases = [['technical','tech','technology'],['outreach'],['eventsandoperation','eventsoperation','eventandoperation','eventsandops','eventsops','eando','events','operation'],['marketing'],['socialmedia','social'],['sponsorship','sponsorships','sponsors'],['designandcontent','designcontent','design','content'],['mlsaszabist','mlsaszabistislamabad','core','mlsa']];
  const index = aliases.findIndex(names => names.includes(name));
  return index < 0 ? 7 : index;
}
const TEAM_ICON = [['technical', 'code'], ['tech', 'code'], ['event', 'calendar'], ['operation', 'chart'], ['outreach', 'handshake'], ['media', 'play']];
const awsIcon = (team) => TEAM_ICON.find(([k]) => String(team || '').toLowerCase().includes(k))?.[1] || 'star';
/* AWS Student Builder Group look: one purple and orange scheme for every team; only the icon changes. */
const AWS = { accent: '#8B5CF6', light: '#C4B5FD', head: '#FF9900', pillA: '#5B21B6', pillB: '#7C3AED', pillBorder: '#C4B5FD', sep: false, text: '#F8F8FC', muted: '#CFC6EE', base: '#0E0524', ink: '#8B5CF6' };
export function paletteFor(team) {
  const p = basePalette(team);
  return { ...p, ...AWS, icon: [awsIcon(team)], index: Math.min(p.index, 6) };
}
function basePalette(team, theme = 'dark') {
  const index = teamIndex(team), p = palettes[index];
  const dark = ['#064a80','#00675e','#58208d','#930b4b','#49309b','#78560b','#a30d17','#185e26'][index];
  return {...p,index,text:theme==='light'?'#122137':index===7?'#f6e4c8':'#f8f8fc',muted:theme==='light'?'#43566d':index===7?'#edd3b1':'#d7def0',ink:theme==='light'?dark:p.accent,base:theme==='light'?'#f8fafc':['#031736','#002b2e','#200a3c','#360018','#100d36','#031a36','#090909','#500012'][index],pale:['#e4f3ff','#e1f7f2','#f0e7fb','#fce7f0','#eee8fc','#fbf2dc','#fbe8e9','#f6e4c8'][index]};
}
export function iconSvg(name, color = 'currentColor') {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="'+color+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+(icons[name]||icons.star).replace(/#fff/g,color)+'</svg>';
}
