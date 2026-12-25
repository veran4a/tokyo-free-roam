import {runJob} from './texture-jobs.js';

self.onmessage=async e=>{
  const {id,name,scale}=e.data;
  try{
    const out=[],list=runJob(name);
    for(const t of list){
      const w=t.canvas.width,h=t.canvas.height,o={imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'};
      if(scale<1&&w>=1024){o.resizeWidth=w*scale;o.resizeHeight=h*scale;o.resizeQuality='high';}
      const bmp=await createImageBitmap(t.canvas,o);
      out.push({key:t.key,sub:t.sub,srgb:t.srgb,rep:t.rep,wrap:t.wrap,bmp});
    }
    self.postMessage({id,out},out.map(o=>o.bmp));
  }catch(err){
    self.postMessage({id,error:String(err&&err.stack||err)});
  }
};
