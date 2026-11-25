// A named sizing convention, not an inferred universal conversion. Dimensions are mm.
export const RING_SIZE_SOURCE = 'https://hanoverjewelers.com/pages/ring-sizing';
const diameters = [15.70,15.90,16.10,16.30,16.51,16.71,16.92,17.13,17.35,17.45,17.75,17.97,18.19,18.35,18.53,18.69,18.89,19.22,19.41,19.62,19.84,20.02,20.20,20.44,20.68,20.85,21.08,21.24,21.49,21.69,21.89,22.10,22.33,22.40,22.60,22.80,23.00,23.20,23.41,23.60,23.81];
export const RING_SIZES = Object.freeze(diameters.map((diameter,i)=>Object.freeze({size:5+i/4,diameter})));
export const RING_DEFAULTS = Object.freeze({
  size:12, fitAllowance:0, bandWidth:6.4, wall:2.4,
  stoneShape:'rectangle', stoneLength:17.8, stoneWidth:11.6, stoneDepth:5.6,
  clearance:.2, removableSeat:true, year:'2019', school:'', engraving:'Dream Big Love Dad',
  leftArt:'helmet', rightArt:'archer', leftText:'DC', rightText:'DC',
  metal:'custom', finish:'satin', bodyColor:'#15171b', goldColor:'#f5f5f5', enamelColor:'#15171b', stoneColor:'#2388e8',
});
export function ringDiameter(size) {
  const row=RING_SIZES.find(r=>r.size===size);
  if(!row)throw new Error('Choose a US size from 5 to 15 in quarter-size steps.');
  return row.diameter;
}
export function ringConfig(input={}) {
  if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Invalid ring recipe.');
  const p={...RING_DEFAULTS};
  const ranges={size:[5,15],fitAllowance:[-.4,.8],bandWidth:[5,10],wall:[1.6,3.5],stoneLength:[8,20],stoneWidth:[6,16],stoneDepth:[2,7],clearance:[.15,.45]};
  for(const [k,[lo,hi]]of Object.entries(ranges)){const n=input[k]??p[k];if(typeof n!=='number'||!Number.isFinite(n)||n<lo||n>hi)throw new Error(`${k} must be between ${lo} and ${hi} mm (size is US).`);p[k]=n;}
  ringDiameter(p.size);
  for(const [k,values]of Object.entries({stoneShape:['rectangle','oval','round'],leftArt:['helmet','archer','star','initials','none'],rightArt:['helmet','archer','star','initials','none'],metal:['silver','gold','custom'],finish:['polished','satin','matte']})){
    p[k]=input[k]??p[k];if(!values.includes(p[k]))throw new Error(`Choose a supported ${k}.`);
  }
  for(const [k,max]of Object.entries({year:4,school:24,engraving:32,leftText:2,rightText:2})){
    const s=input[k]??p[k];if(typeof s!=='string'||s.length>max||/[^\x20-\x7e]/.test(s))throw new Error(`${k}: use up to ${max} basic Latin letters, digits or punctuation.`);p[k]=s.trim();
  }
  if(p.year&&!/^\d{4}$/.test(p.year))throw new Error('Year must be four digits, or blank.');
  p.removableSeat=input.removableSeat??p.removableSeat;if(typeof p.removableSeat!=='boolean')throw new Error('Choose a removable or integrated stone seat.');
  for(const k of ['bodyColor','goldColor','enamelColor','stoneColor']){p[k]=input[k]??p[k];if(typeof p[k]!=='string'||!/^#[0-9a-f]{6}$/i.test(p[k]))throw new Error('Use six-digit hex colors.');}
  if(p.stoneShape==='round'&&p.stoneLength!==p.stoneWidth)throw new Error('A round stone needs equal length and width.');
  return p;
}
export function validateRingSources(sources) {
  if(sources===undefined)return;
  if(!Array.isArray(sources)||sources.length>12)throw new Error('Invalid ring recipes.');
  const seen=new Set();
  for(const s of sources){
    if(!s||s.version!==1||typeof s.id!=='string'||seen.has(s.id)||typeof s.name!=='string'||s.name.length>70||!Array.isArray(s.partIds)||s.partIds.length>12||s.partIds.some(x=>typeof x!=='string')||!Array.isArray(s.placement)||s.placement.length!==3||s.placement.some(x=>!Number.isFinite(x)||Math.abs(x)>10000))throw new Error('Invalid saved ring recipe.');
    seen.add(s.id);ringConfig(s.parameters);
  }
}
