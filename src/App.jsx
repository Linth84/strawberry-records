import {useState,useEffect} from 'react'
import './App.css'
import { FFmpeg } from '@ffmpeg/ffmpeg'
import { fetchFile } from '@ffmpeg/util'
const coreURL = new URL(
  `${import.meta.env.BASE_URL}ffmpeg/ffmpeg-core.js`,
  window.location.origin
).href;

const wasmURL = new URL(
  `${import.meta.env.BASE_URL}ffmpeg/ffmpeg-core.wasm`,
  window.location.origin
).href;
export default function App(){
 const [file,F]=useState(null),[url,U]=useState(''),[rpm,R]=useState(20),[size,S]=useState(95),[minutes,M]=useState(0),[seconds,T]=useState(37),[loop,L]=useState(false),[playing,P]=useState(true),[busy,B]=useState(false),[progress,G]=useState(0),[error,E]=useState(''),[x,X]=useState(50),[y,Y]=useState(50);
 useEffect(()=>{if(!file){U('');return}const u=URL.createObjectURL(file);U(u);return()=>URL.revokeObjectURL(u)},[file]);
 const requested=Math.max(1,minutes*60+seconds),turn=Math.round(3600/rpm),frames=loop?Math.ceil(requested*60/turn)*turn:requested*60,actualRpm=loop?3600/turn:rpm;
 async function render(){
 B(true);G(0);E('');const ffmpeg=new FFmpeg();
 try{
 await ffmpeg.load({coreURL,wasmURL});
 const canvas=document.createElement('canvas');canvas.width=canvas.height=2160;
 const ctx=canvas.getContext('2d');const img=await createImageBitmap(file);
 const side=1080*size/100,scale=Math.min(side/img.width,side/img.height);
 ctx.drawImage(img,1080-side*x/100+(side-img.width*scale)/2,1080-side*y/100+(side-img.height*scale)/2,img.width*scale,img.height*scale);img.close();
 const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
 await ffmpeg.writeFile('input.png',await fetchFile(png));
 ffmpeg.on('progress',({progress})=>G(Math.max(0,Math.min(99,Math.floor(progress*100)))));
 const filter=`format=rgba,rotate=2*PI*${actualRpm}/60*t:ow=iw:oh=ih:c=black@0,crop=1920:1080,format=gbrap,premultiply=inplace=1,format=yuv420p`;
 const code=await ffmpeg.exec(['-loop','1','-framerate','60','-i','input.png','-vf',filter,'-frames:v',String(frames),'-an','-c:v','libx264','-preset','ultrafast','-crf','18','-threads','1','-movflags','+faststart','output.mp4']);
 if(code!==0)throw Error('FFmpeg terminó con código '+code);
 const bytes=await ffmpeg.readFile('output.mp4');const u=URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}));const a=document.createElement('a');a.href=u;a.download='Strawberry_Records.mp4';a.click();setTimeout(()=>URL.revokeObjectURL(u),60000);G(100);
 }catch(e){E(e.message||String(e))}finally{ffmpeg.terminate();B(false)}
 }

 return <div className="studio"><header><h1>🍓 Strawberry Records</h1><p>VINYL ANIMATOR</p></header><main><section><div className="preview">{url?<img key={url} src={url} style={{width:`${size*9/16}%`,height:`${size}%`,transformOrigin:`${x}% ${y}%`,'--dx':`${50-x}%`,'--dy':`${50-y}%`,animationDuration:`${60/actualRpm}s`,animationPlayState:playing?'running':'paused'}}/>:<span>Elegí tu vinilo</span>}</div><div className="bar"><span>1920 × 1080 · 60 FPS</span><button onClick={()=>P(!playing)}>{playing?'Pausa':'Reproducir'}</button></div></section><aside><h2>Vinyl settings</h2><label>Imagen PNG / JPG / WebP<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>F(e.target.files[0]||null)} disabled={busy}/></label><label>Velocidad<select value={rpm} onChange={e=>R(+e.target.value)}>{[10,15,20,25,100/3,45].map(v=><option key={v} value={v}>{v===100/3?'33⅓':v} RPM</option>)}</select></label><label>Tamaño: {size}%<input type="range" min="20" max="100" value={size} onChange={e=>S(+e.target.value)}/></label><h3>Centro de rotación</h3>{[["X",x,X],["Y",y,Y]].map(([axis,value,set])=><label key={axis}>Centro {axis}: {value.toFixed(2)}%<input type="range" min="45" max="55" step="0.01" value={value} onChange={e=>set(+e.target.value)}/><input type="number" min="45" max="55" step="0.01" value={value} onChange={e=>set(Math.max(45,Math.min(55,+e.target.value)))}/></label>)}<button onClick={()=>{X(50);Y(50)}}>Restablecer centro</button><label>Minutos<input type="number" min="0" max="60" value={minutes} onChange={e=>M(Math.max(0,Math.min(60,Math.floor(+e.target.value)||0)))}/></label><label>Segundos<input type="number" min="0" max="59" value={seconds} onChange={e=>T(Math.max(0,Math.min(59,Math.floor(+e.target.value)||0)))}/></label><label className="check"><input type="checkbox" checked={loop} onChange={e=>L(e.target.checked)}/> Bucle perfecto</label><p>Duración: {(frames/60).toFixed(3)} s · {frames} frames</p><button className="export" disabled={!file||busy} onClick={render}>{busy?'Renderizando…':'Export MP4'}</button>{busy&&<><progress max="100" value={progress}/><span>{progress}%</span></>}{error&&<p className="error">{error}</p>}</aside></main></div>
}
