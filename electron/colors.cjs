const COLOR_VERSION = 3;
function pixelColor(r, g, b) {
  const max=Math.max(r,g,b), min=Math.min(r,g,b), delta=max-min, saturation=max ? delta/max : 0;
  if (max<42) return 'black';
  // Dark navy shadows and weakly tinted neutrals are not visible blue areas.
  if (delta<32 || saturation<.30 || (max<85 && delta<48)) return min>185 ? 'white' : 'gray';
  let hue=max===r?((g-b)/delta)%6:max===g?(b-r)/delta+2:(r-g)/delta+4;
  hue=(hue*60+360)%360;
  // Warm skin and brown belong with orange, not red. Pale pink is distinct from red.
  if (hue<12 || hue>=345) return r>180 && g>95 && b>100 ? 'pink' : (g<r*.60 ? 'red' : 'orange');
  return hue<50?'orange':hue<72?'yellow':hue<165?'green':hue<255?'blue':hue<300?'purple':'pink';
}
function paletteFromPixels(pixels, bgra = false) {
  const counts={}; let total=0;
  for(let i=0;i<pixels.length;i+=4) {
    const alpha=pixels[i+3]/255; if(alpha<.5) continue;
    const color=pixelColor(pixels[i+(bgra?2:0)],pixels[i+1],pixels[i+(bgra?0:2)]);
    counts[color]=(counts[color]||0)+alpha; total+=alpha;
  }
  return Object.entries(counts).map(([color,count])=>({color,share:total?count/total:0})).sort((a,b)=>b.share-a.share);
}
function imagePalette(image) {
  const size=image.getSize(), factor=Math.min(1,128/Math.max(size.width,size.height));
  return paletteFromPixels(image.resize({width:Math.max(1,Math.round(size.width*factor)),height:Math.max(1,Math.round(size.height*factor))}).toBitmap(),true);
}
module.exports={COLOR_VERSION,pixelColor,paletteFromPixels,imagePalette};
