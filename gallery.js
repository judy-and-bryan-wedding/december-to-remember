import {config} from './config.js';

const OPEN_AT=new Date('2026-12-27T16:00:00+08:00').getTime();
const OPEN_LABEL='December 27, 2026 at 4:00 PM Philippine time';
const PHOTO_SLOTS=['1.jpg','2.jpg','3.jpg','4.jpg','5.jpg'];
const $=id=>document.getElementById(id);
const card=$('upload-card');
const picker=$('guest-photos');
const addButton=$('add-photos');
const message=$('upload-message');
const dateLabel=$('unlock-date');
const statusBox=$('gallery-status');
const grid=$('guest-pictures');
const viewer=$('photo-viewer');
let db;
let displayedUrls = [];
let galleryVisible = false;
new IntersectionObserver(([entry]) => {
  galleryVisible = entry.isIntersecting;
}).observe(card.closest('section') || card);

function status(text){statusBox.textContent=text;}

function setUploadState(){
  const isOpen=Date.now()>=OPEN_AT;
  picker.disabled=!isOpen;
  addButton.disabled=!isOpen;
  card.classList.toggle('is-open',isOpen);
  if(isOpen){
    message.textContent='Choose up to five of your favorite photos from the celebration.';
    dateLabel.querySelector('span').textContent='Uploads are now open';
    addButton.innerHTML='<span aria-hidden="true">📷</span> Add photos';
  }
  return isOpen;
}

async function loadGallery(){
  try{
    const {data:root,error}=await db.storage.from('wedding').list('',{limit:1000,sortBy:{column:'created_at',order:'desc'}});
    if(error)throw error;
    const folders=(root||[]).filter(item=>!item.id&&item.name!=='.emptyFolderPlaceholder');
    const groups=await Promise.all(folders.map(async folder=>{
      const {data,error}=await db.storage.from('wedding').list(folder.name,{limit:PHOTO_SLOTS.length,sortBy:{column:'created_at',order:'desc'}});
      if(error)return [];
      return (data||[]).filter(file=>file.id&&/\.jpe?g$/i.test(file.name)).map(file=>{
        const path=folder.name+'/'+file.name;
        return db.storage.from('wedding').getPublicUrl(path).data.publicUrl;
      });
    }));
    const urls=groups.flat();
    if(!grid.hidden && urls.length===displayedUrls.length && urls.every((url,i)=>url===displayedUrls[i]))return;
    displayedUrls=urls;
    grid.replaceChildren();
    urls.forEach(url=>{
      const button=document.createElement('button');
      const image=document.createElement('img');
      button.type='button';
      button.className='gallery-photo';
      button.setAttribute('aria-label','Open guest photograph');
      image.src=url;
      image.alt='Guest wedding photograph';
      image.loading='lazy';
      button.append(image);
      button.addEventListener('click',()=>{
        viewer.querySelector('img').src=url;
        viewer.showModal();
      });
      grid.append(button);
    });
    grid.hidden=!urls.length;
    if(urls.length)status(urls.length+' shared '+(urls.length===1?'memory':'memories')+' in our gallery.');
    else if(Date.now()<OPEN_AT)status('The gallery is connected. Photo sharing opens on '+OPEN_LABEL+'.');
    else status('The gallery is ready for the first wedding photo.');
  }catch(error){
    grid.hidden=true;
    status(error.message?.toLowerCase().includes('bucket')?'The wedding storage bucket is not ready yet. Run supabase.sql in Supabase.':'We could not load the gallery right now. Please try again shortly.');
    console.error('Gallery load failed:',error);
  }
}

async function compressPhoto(file){
  const source=await createImageBitmap(file);
  let limit=Math.min(1600,Math.max(source.width,source.height));
  try{
    while(limit>=640){
      const scale=Math.min(1,limit/Math.max(source.width,source.height));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(source.width*scale));
      canvas.height=Math.max(1,Math.round(source.height*scale));
      canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);
      for(const quality of [.82,.68,.52,.4,.3]){
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
        if(blob&&blob.size<=350000)return blob;
      }
      limit=Math.floor(limit*.8);
    }
  }finally{source.close();}
  throw new Error('One photo could not be compressed below the upload limit.');
}

async function ensureGuestSession(){
  const {data:{session}}=await db.auth.getSession();
  if(session)return session.user;
  const {data,error}=await db.auth.signInAnonymously();
  if(error)throw error;
  return data.user;
}

async function uploadPhotos(files){
  if(Date.now()<OPEN_AT)throw new Error('Photo sharing opens on '+OPEN_LABEL+'.');
  if(!files.length)return;
  if(files.length>PHOTO_SLOTS.length)throw new Error('Please choose no more than five photos.');
  if(files.some(file=>!file.type.startsWith('image/')))throw new Error('Please choose image files only.');
  const user=await ensureGuestSession();
  const {data:existing,error:listError}=await db.storage.from('wedding').list(user.id,{limit:PHOTO_SLOTS.length});
  if(listError)throw listError;
  const used=new Set((existing||[]).map(file=>file.name));
  const slots=PHOTO_SLOTS.filter(name=>!used.has(name));
  if(!slots.length)throw new Error('You have already shared your five photos. Thank you!');
  if(files.length>slots.length)throw new Error('You can add '+slots.length+' more '+(slots.length===1?'photo':'photos')+'.');
  for(let index=0;index<files.length;index++){
    status('Preparing photo '+(index+1)+' of '+files.length+'…');
    const blob=await compressPhoto(files[index]);
    const {error}=await db.storage.from('wedding').upload(user.id+'/'+slots[index],blob,{contentType:'image/jpeg',cacheControl:'3600',upsert:false});
    if(error)throw error;
  }
  status('Thank you! '+files.length+' '+(files.length===1?'photo was':'photos were')+' added to the gallery.');
  await loadGallery();
}

async function start(){
  setUploadState();
  const wait=OPEN_AT-Date.now();
  if(wait>0)setTimeout(setUploadState,Math.min(wait+1000,2147483647));
  try{
    if(!config.url||!config.key)throw new Error('Supabase is not configured.');
    const {createClient}=await import('https://esm.sh/@supabase/supabase-js@2');
    db=createClient(config.url,config.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
    await loadGallery();
    setInterval(()=>{
      if(galleryVisible && !document.hidden)loadGallery();
    },60000);
  }catch(error){
    status('The shared gallery could not connect. Please try again shortly.');
    console.error('Supabase setup failed:',error);
  }
}

addButton.addEventListener('click',()=>picker.click());
picker.addEventListener('change',async()=>{
  addButton.disabled=true;
  picker.disabled=true;
  try{await uploadPhotos([...picker.files]);}
  catch(error){
    if(error.code==='anonymous_provider_disabled')status('Anonymous Sign-Ins must be enabled in Supabase before guests can upload.');
    else status(error.message||'The photos could not be uploaded. Please try again.');
    console.error('Photo upload failed:',error);
  }finally{
    picker.value='';
    setUploadState();
  }
});
$('close-photo').addEventListener('click',()=>viewer.close());
viewer.addEventListener('click',event=>{if(event.target===viewer)viewer.close();});

start();
