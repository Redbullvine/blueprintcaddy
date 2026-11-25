// Original full-volume character recipes for manual editing. No image conversion
// or downloaded character mesh; all forms use the local geometry operations.
export function createFigureCatalog(s, op, segment) {
  const skin='#99bfae', eyes='#202b31', base='#39474a';
  const ellipsoid=(name,size,position,rotation=[])=>s(name,'sphere',size,position,rotation,{},skin);
  const limb=(name,a,b,diameter)=>segment(name,a,b,diameter,skin);
  const recipes={
    'cheeky-alien':()=>[
      s('Standing base','cylinder',[54,40,4],[0,0,2],[],{},base),
      ...[-1,1].flatMap(side=>[
        ellipsoid(side<0?'Left foot':'Right foot',[12,22,8],[side*9,-4,6]),
        limb(side<0?'Left leg':'Right leg',[side*9,0,10],[side*7,1,38],7),
      ]),
      ellipsoid('Hips',[22,14,18],[0,0,41]),
      s('Torso','egg',[24,16,32],[0,0,57],[180,0,0],{},skin),
      ellipsoid('Shoulders',[29,15,11],[0,0,69]),
      s('Neck','capsule',[7,8,13],[0,0,80],[],{},skin),
      op('Head with facial recesses','subtract',[
        s('Cranium and chin','teardrop',[36,28,35],[0,0,99],[180,0,0],{},skin),
        s('Mouth recess','sphere',[8,5,1.7],[0,-9,89.6]),
        ...[-1,1].map(side=>s('Nostril recess','cylinder',[1.3,1.3,5],[side*1.4,-11,94],[90,0,0])),
      ],skin),
      ...[-1,1].map(side=>s(side<0?'Left eye':'Right eye','sphere',[12.5,5.8,18],[side*9,-12.8,101],[0,side*28,0],{},eyes)),
      limb('Left upper arm',[-14,0,69],[-20,-1,54],6.5),
      limb('Left forearm',[-20,-1,54],[-13,-6,43],5.8),
      ellipsoid('Hand resting on hip',[8,7,10],[-12,-7,43]),
      limb('Raised upper arm',[14,0,69],[25,-1,61],6.5),
      limb('Raised forearm',[25,-1,61],[29,-2,80],6.5),
      s('Raised palm','rounded',[11,6.8,10],[29,-2,87],[],{radius:2},skin),
      limb('Extended middle finger',[29,-2,91],[29,-2,105],3.8),
      ellipsoid('Folded index finger',[3.8,4.6,6],[25.5,-5,90]),
      ellipsoid('Folded ring finger',[3.8,4.6,6],[32.5,-5,89.8]),
      ellipsoid('Folded little finger',[3,4.3,5],[35.3,-3.2,87.8]),
      s('Folded thumb','capsule',[3.8,4.5,7],[24.8,-5.8,85],[0,70,0],{},skin),
    ],
  };
  const definitions=[{
    id:'cheeky-alien', name:'Cheeky alien', category:'Figures',
    description:'A standing alien with large tilted eyes, a hand on its hip and one raised middle finger.',
    height:120, shells:1,
    note:'Fixed-pose cartoon starter with a real front, back and sides. Keep parts separate to reshape them; STL export fuses their overlaps into one figure. Small fingers and raised arms need a slicer/support check. Colors stay in the project; STL carries geometry only.',
  }];
  return {recipes,definitions};
}
