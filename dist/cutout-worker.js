'use strict';
importScripts('vendor/ort/ort.min.js');
ort.env.wasm.wasmPaths=new URL('vendor/ort/',self.location.href).href;
ort.env.wasm.numThreads=1;
let session;
self.onmessage=async({data})=>{try{
 self.postMessage({stage:'Đang tải bộ tách nền…'});
 session=session||await ort.InferenceSession.create('models/u2netp.onnx',{executionProviders:['wasm'],graphOptimizationLevel:'all'});
 self.postMessage({stage:'Đang nhận diện chủ thể…'});
 const result=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',new Float32Array(data),[1,3,320,320])});
 const prediction=result[session.outputNames[0]].data;let min=Infinity,max=-Infinity;for(let i=0;i<102400;i++){min=Math.min(min,prediction[i]);max=Math.max(max,prediction[i])}
 if(max-min<1e-6)throw Error('Không nhận diện được chủ thể trong ảnh này.');
 const mask=new Uint8Array(102400);for(let i=0;i<mask.length;i++)mask[i]=Math.round((prediction[i]-min)/(max-min)*255);
 self.postMessage({mask:mask.buffer},[mask.buffer]);
 }catch(e){self.postMessage({error:'Không tách được nền. Vui lòng thử lại hoặc dùng ảnh rõ chủ thể hơn.'})}};
