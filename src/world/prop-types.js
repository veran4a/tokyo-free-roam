export const PROPS=[
  {id:'rail',mass:28,half:[.06,.45,2],kind:'metal',drag:.9,pieces:3},
  {id:'fence',mass:16,half:[.06,.55,1.2],kind:'wood',drag:.6,pieces:7},
  {id:'sign',mass:12,half:[.32,.9,.05],kind:'metal',drag:.7,pieces:0},
  {id:'cone',mass:3,half:[.18,.35,.18],kind:'plastic',drag:.2,pieces:0},
  {id:'barrier',mass:22,half:[.24,.45,.75],kind:'plastic',drag:.8,pieces:0},
  {id:'bin',mass:14,half:[.3,.5,.3],kind:'plastic',drag:.6,pieces:0},
  {id:'planter',mass:20,half:[.4,.4,.4],kind:'wood',drag:.7,pieces:6},
  {id:'barricade',mass:18,half:[.08,.5,.9],kind:'wood',drag:.6,pieces:6},
  {id:'delineator',mass:2,half:[.06,.42,.06],kind:'plastic',drag:.1,pieces:0},
  {id:'crate',mass:12,half:[.32,.32,.32],kind:'wood',drag:.5,pieces:6}
];
export const PROP=Object.fromEntries(PROPS.map((p,i)=>[p.id,i]));
