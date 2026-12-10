/* Palettes, plant footprints, tree species and stone sizes. */
export const PAL={
 cottage:{n:'Cottage',w:{shrub:.9,flower:1,grass:.5,spire:.3,ground:.4},shrub:['#3e6a35','#4b7a3b','#5a8a43','#33593a','#6b6f8c'],flower:['#5878d2','#4766c0','#d6707c','#8b82c6','#ecebe2'],grass:['#d6d07a','#c8cf86','#e0d68a'],spire:['#a7b19a','#c2bcae','#b98aa0'],ground:['#7aa462','#8fb575','#a3bf7e']},
 meadow:{n:'Meadow',w:{shrub:.3,flower:1,grass:1,spire:.35,ground:.6},shrub:['#55843f','#679448','#4a7a3a'],flower:['#e8c246','#f1eee2','#d5655a','#9cb6e6'],grass:['#bcd07a','#cfd98e','#a9c46c'],spire:['#c9a6d6','#f0e6c8'],ground:['#8cbc6a','#a2c97c']},
 shade:{n:'Shade',w:{shrub:1,flower:.6,grass:.3,spire:.25,ground:1},shrub:['#2e5233','#3a6340','#46704a'],flower:['#e9e7f1','#a99ddb','#6c5fa6'],grass:['#93b064','#7fa35e'],spire:['#7f9b88','#d9d4ea'],ground:['#4f7d4a','#5f8d55','#3f6a42']},
 prairie:{n:'Prairie',w:{shrub:.25,flower:.7,grass:1.1,spire:.6,ground:.3},shrub:['#6a7d45','#7c8a50','#5d7440'],flower:['#c2668a','#e3974a','#7a58a5','#f0d36a'],grass:['#d8c17a','#c9a96c','#e2d394'],spire:['#b89f7a','#9a7eb2','#c9b7d9'],ground:['#9aa866','#b0b878']}};
export const TYPES=['shrub','flower','grass','spire','ground'];
export const RANGE={shrub:[.38,.62],flower:[.3,.46],grass:[.55,.9],spire:[.2,.28],ground:[.26,.42]};
export const SP={malus:{n:'Malus',leaf:['#4d7c39','#5c8b42','#6a974b'],acc:['#a25a5b','#b97272'],ap:.2,shape:'round',hm:.7,cw:.34,bark:'#a5462f'},
 quercus:{n:'Quercus',leaf:['#3d6c33','#4a7b39','#588942'],shape:'round',hm:1,cw:.32,bark:'#b493a6'},
 cedrus:{n:'Cedrus',leaf:['#4b8180','#5a908e','#69a099'],shape:'tier',hm:1,cw:.27,bark:'#9a8ca4'},
 pinus:{n:'Pinus',leaf:['#2e5435','#38613f','#284a31'],shape:'cone',hm:1.1,cw:.22,bark:'#8a5038'}};
export const STC=['#b9b4aa','#a7a299','#c7c2b8','#99948b'], SB={S:.35,M:.6,L:1};
