const sharp=require('sharp');
async function decodeIndexedImage(file){
 const metadata=await sharp(file,{failOn:'error',limitInputPixels:150000000}).metadata();
 if(!metadata.width||!metadata.height)throw new Error('Image dimensions are unavailable');
 const swap=[5,6,7,8].includes(metadata.orientation);
 const width=swap?metadata.height:metadata.width,height=swap?metadata.width:metadata.height;
 const thumbnail=await sharp(file,{failOn:'error',limitInputPixels:150000000}).rotate().resize({width:480,height:640,fit:'inside',withoutEnlargement:true}).flatten({background:'#ffffff'}).toColourspace('srgb').jpeg({quality:85}).toBuffer();
 return {width,height,thumbnail};
}
module.exports={decodeIndexedImage};
