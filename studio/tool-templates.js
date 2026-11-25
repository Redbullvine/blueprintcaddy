// Original workshop starter recipes. Dimensions are design assumptions, not
// measurements of a commercial tool. No downloaded meshes or hosted services.
export function createToolCatalog(s, op) {
  const blue='#679dbb', gold='#d5ad6d', pale='#a4c7ba';
  const p=(name,points,depth,plane='XY',position=[0,0,0],color=blue)=>({name,profile:{points,depth,plane},position,rotation:[0,0,0],color});
  const block=(name,size,position,color=blue)=>s(name,'box',size,position,[],{},color);
  const hole=(name,diameter,height,position)=>s(name,'cylinder',[diameter,diameter,height],position);
  // A real side profile with two bends and a blunt, tapered working end.
  // Profile u is world Y, v is world Z; extrusion supplies the tool width.
  const bent=(name,width,length=150,rise=14)=>p(name,[[0,0],[105,0],[125,rise-3],[length,rise-3],[length,rise-1.8],[124,rise+2],[103,5],[0,5]],width,'YZ',[-width/2,0,0]);
  const fork=(name,width,slot=7,rise=14)=>op(name,'subtract',[
    bent('Bent body',width,150,rise),
    hole('Rounded slot end',slot,50,[0,137,10]),
    block('Open slot',[slot,30,50],[0,152,10]),
  ],blue);
  const scraper=(width,length=110)=>[
    p('Tapered scraper blade',[[0,0],[42,0],[42,1.2],[22,4],[0,4]],width,'YZ',[-width/2,length-42,0]),
    s('Handle','rounded',[22,length-24,7],[0,(length-24)/2,4.5],[],{radius:2},blue),
  ];
  const recipes={
    'trim-slim':()=>[bent('Slim bent trim wedge',16)],
    'trim-fork':()=>[fork('Narrow clip fork',24,7)],
    'trim-wide-fork':()=>[fork('Wide panel fork',38,12,18)],
    'trim-ring-fork':()=>[op('Ring handle and fork','subtract',[
      op('Ring and shaft','union',[hole('Outer ring',46,5,[0,15,2.5]),fork('Raised fork',23,8)],blue),
      hole('Finger opening',27,12,[0,15,2.5]),
    ],blue)],
    'trim-paddle':()=>[p('Broad double wedge',[[0,0],[100,0],[125,8],[125,9.4],[98,5],[25,5],[0,1.4]],48,'YZ',[-24,0,0])],
    'scraper-wide':()=>scraper(65),
    'scraper-narrow':()=>scraper(25,125),
    'corner-finisher':()=>[p('Chamfered finishing paddle',[[-30,-25],[20,-25],[30,-15],[30,25],[-30,25]],4,'XY',[0,0,0],gold)],
    'sanding-block':()=>[
      block('Flat sanding sole',[65,105,12],[0,0,6],gold),
      s('Grip','rounded',[32,66,22],[0,0,21],[],{radius:6},gold),
    ],
    'sanding-stick':()=>[op('Detail sanding stick','union',[
      block('Abrasive backing',[14,100,6],[0,50,3],gold),
      s('Grip','rounded',[20,45,10],[0,-19,5],[],{radius:3},gold),
    ],gold)],
    'sanding-round':()=>[s('Half-round sanding former','hemisphere',[44,105,22],[0,0,11],[],{},gold)],
    'corner-square':()=>[op('Right angle alignment fence','union',[
      block('First fence',[100,8,20],[50,4,10],pale),block('Second fence',[8,92,20],[4,54,10],pale),
    ],pale)],
    'triangle-guide':()=>[op('45 degree layout triangle','subtract',[
      p('Outer triangle',[[0,0],[100,0],[0,100]],5,'XY',[0,0,0],pale),
      p('Inner opening',[[10,10],[74,10],[10,74]],9,'XY',[0,0,-2],pale),
    ],pale)],
    'center-finder':()=>[
      op('Right angle fence','union',[block('X fence',[90,8,12],[45,-4,6],pale),block('Y fence',[8,98,12],[-4,41,6],pale)],pale),
      // The inside marking edge lies exactly on x=y, bisecting the 90-degree fence.
      p('Bisecting marking edge',[[-5,-8],[75,72],[75,75],[-5,-5]],3,'XY',[0,0,10],pale),
    ],
    'marking-guide':()=>[op('Pencil marking guide','subtract',[
      block('Guide bar',[120,25,5],[0,0,2.5],pale),
      ...[-40,-20,0,20,40].map((x,i)=>hole(`Marking hole ${i+1}`,3,12,[x,0,2.5])),
    ],pale)],
    'v-cradle':()=>[p('90 degree V cradle',[[-25,0],[25,0],[25,30],[20,30],[0,10],[-20,30],[-25,30]],65,'XZ',[0,32.5,0],pale)],
    'spacer-set':()=>[2,4,6,8].map((h,i)=>block(`${h} mm spacer at starter size`,[20,40,h],[(i-1.5)*28,0,h/2],gold)),
    'tapered-shim':()=>[p('Blunt tapered shim',[[0,0],[100,0],[100,8],[0,1]],25,'YZ',[-12.5,0,0],gold)],
    'parts-tray':()=>[op('Small parts tray','subtract',[
      block('Outside',[100,70,18],[0,0,9],pale),block('Open compartment',[94,64,20],[0,0,13],pale),
    ],pale)],
    'bit-organizer':()=>[op('Twelve pocket bit holder','subtract',[
      block('Holder',[92,36,16],[0,0,8],pale),
      ...[-35,-21,-7,7,21,35].flatMap((x,i)=>[-8,8].map((y,j)=>s(`Hex pocket ${i*2+j+1}`,'hexagonal',[8,9.2376,16],[x,y,12]))),
    ],pale)],
  };
  const tool=(id,name,category,description,defaultSize,sizeAxis,note,shells=1)=>({id,name,category,description,defaultSize,sizeAxis,sizeLabel:sizeAxis===0?'Overall width':'Overall length',note,shells,usage:category==='Trim tools'?'Pry prototype · strength untested':'Workshop prototype · check fit'});
  const pry='Reference geometry for fitting and redesign. Tip strength, layer bonding and surface marking are untested; test a sample before prying.';
  const sanding='Add your own abrasive sheet. Adhesion, grip and flatness need checking on the printed part.';
  const definitions=[
    tool('trim-slim','Slim bent trim wedge','Trim tools','A narrow body with a raised, tapered working tip.',150,1,pry),
    tool('trim-fork','Angled clip fork','Trim tools','A bent tip with a real open, round-ended 7 mm slot at starter size.',150,1,pry),
    tool('trim-wide-fork','Wide panel fork','Trim tools','A broader raised fork with a 12 mm open slot at starter size.',150,1,pry),
    tool('trim-ring-fork','Ring-handle clip fork','Trim tools','A finger ring, long shaft and bent, slotted working end.',158,1,pry),
    tool('trim-paddle','Broad trim paddle','Trim tools','A wide paddle with two blunt tapers and a raised end.',125,1,pry),
    tool('scraper-wide','Wide handled scraper','Scrapers & finishing','A tapered 65 mm blade and overlapping handle, kept separately editable.',110,1,'Plastic scraper prototype. Test on scrap for scratching; the blade edge is blunt.'),
    tool('scraper-narrow','Narrow handled scraper','Scrapers & finishing','A longer handle and narrow, tapered 25 mm blade.',125,1,'Plastic scraper prototype. Test on scrap for scratching; the blade edge is blunt.'),
    tool('corner-finisher','Corner finishing paddle','Scrapers & finishing','A flat spreader with a chamfered corner for shaping a bead or filler.',60,0,'A starting profile, without calibrated bead sizes. Check material compatibility with the filler.'),
    tool('sanding-block','Handled sanding block','Sanding tools','A rectangular sanding sole with a separate rounded grip.',105,1,sanding),
    tool('sanding-stick','Detail sanding stick','Sanding tools','A narrow backing and enlarged grip for small areas.',141.5,1,sanding),
    tool('sanding-round','Curved sanding former','Sanding tools','A half-ellipsoid backing for shaping curved surfaces.',105,1,sanding),
    tool('corner-square','Corner alignment square','Layout & guides','Two perpendicular upright faces for arranging a corner.',100,0,'An alignment aid, not a calibrated square or a load-bearing clamp. Check the printed angle.'),
    tool('triangle-guide','45-degree layout triangle','Layout & guides','A right isosceles triangle with an open center.',100,0,'A marking aid. Verify straightness and the angle against a known reference.'),
    tool('center-finder','Round-stock center finder','Layout & guides','A right-angle fence and separate bisecting marking edge.',98,0,'Place round stock against both inner fence faces; mark along the edge, turn the stock and repeat. Verify accuracy on a test piece.'),
    tool('marking-guide','Five-hole marking guide','Layout & guides','Five 3 mm pencil holes at 20 mm spacing at starter size.',120,0,'For marking only. Printed holes are not hardened drill bushings. Resizing changes hole sizes and spacing.'),
    tool('v-cradle','V-shaped alignment cradle','Layout & guides','A solid block with an open 90-degree V for positioning round stock.',65,1,'A positioning aid. Verify the fit; holding strength and machining use are untested.'),
    tool('spacer-set','Four spacer blocks','Workshop aids','Separate blocks in 2, 4, 6 and 8 mm thicknesses at starter size.',104,0,'Four separate pieces. Resizing changes every thickness; part names describe starter sizes only. Measure the prints.',4),
    tool('tapered-shim','Tapered spacer shim','Workshop aids','A 100 mm long wedge rising from 1 to 8 mm at starter size.',100,1,'For fit experiments and light positioning. Do not assume structural support capacity.'),
    tool('parts-tray','Small parts tray','Workshop aids','An open tray with a solid bottom and 3 mm walls at starter size.',100,0,'For organizing small parts. Check the wall and bottom thickness after resizing.'),
    tool('bit-organizer','Twelve-pocket bit holder','Workshop aids','Twelve blind hexagonal pockets in a solid base.',92,0,'8 mm across-flat pockets at starter size. Measure your bits and adjust clearance; this is storage, not a torque tool.'),
  ];
  return {recipes,definitions};
}
