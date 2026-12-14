(() => {
const API="https://starlink-ai-api.oderajo.workers.dev/public/ai/chat";
const log=document.getElementById("ai-chat-log"),form=document.getElementById("ai-chat-form"),input=document.getElementById("ai-message"),fileInput=document.getElementById("ai-image"),cameraInput=document.getElementById("ai-camera"),preview=document.getElementById("ai-image-preview"),send=document.getElementById("ai-send"),voice=document.getElementById("ai-voice"),status=document.getElementById("ai-chat-status");
if(!log||!form||!input||!fileInput||!cameraInput||!preview||!send||!voice||!status)return;
// Explicitly request the rear camera on mobile browsers; also normalizes older cached HTML.
cameraInput.setAttribute("accept","image/*");cameraInput.setAttribute("capture","environment");
let imageData="",imageName="",conversationId="";
const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
let recognition=null,voiceActive=false;
if(!SpeechRecognition){voice.disabled=true;voice.title="Voice typing is not supported in this browser. Try Chrome.";voice.textContent="🎙 Voice unavailable";}
else{
  recognition=new SpeechRecognition();recognition.lang="en-KE";recognition.continuous=false;recognition.interimResults=true;
  recognition.onstart=()=>{voiceActive=true;voice.textContent="■ Stop speaking";voice.setAttribute("aria-pressed","true");status.textContent="Listening… speak clearly. Your words will appear in the message box.";};
  recognition.onresult=event=>{let finalText="",interimText="";for(let i=event.resultIndex;i<event.results.length;i++){const part=event.results[i][0].transcript;if(event.results[i].isFinal)finalText+=part;else interimText+=part;}if(finalText){input.value=(input.value.trim()?input.value.trim()+" ":"")+finalText.trim();input.dispatchEvent(new Event("input",{bubbles:true}));}if(interimText)status.textContent="Hearing: "+interimText;};
  recognition.onerror=event=>{status.textContent=event.error==="not-allowed"?"Microphone permission was denied. Allow microphone access in your browser settings.":event.error==="no-speech"?"No speech detected. Tap Speak and try again.":"Voice recognition error: "+event.error+". You can type your message instead.";};
  recognition.onend=()=>{voiceActive=false;voice.textContent="🎙 Speak";voice.setAttribute("aria-pressed","false");if(status.textContent==="Listening… speak clearly. Your words will appear in the message box.")status.textContent="Voice input finished. Review your words, then send your message.";};
  voice.addEventListener("click",()=>{if(voiceActive){recognition.stop();return;}try{recognition.start();}catch(error){status.textContent="Voice recognition could not start. Please try again.";}}); 
}
try{conversationId=localStorage.getItem("starlink_ai_public_conversation")||"";}catch{}
function appendInline(parent,text){
  const pattern=/(\\*\\*([^*]+)\\*\\*|__([^_]+)__|\\*([^*]+)\\*|_([^_]+)_|`([^`]+)`|\\[([^\\]]+)\\]\\((https?:\\/\\/[^\\s)]+)\\))/g;
  let last=0,match;
  while((match=pattern.exec(text))){
    if(match.index>last)parent.appendChild(document.createTextNode(text.slice(last,match.index)));
    let el;
    if(match[2]||match[3]){el=document.createElement("strong");el.textContent=match[2]||match[3];}
    else if(match[4]||match[5]){el=document.createElement("em");el.textContent=match[4]||match[5];}
    else if(match[6]){el=document.createElement("code");el.textContent=match[6];}
    else if(match[7]&&match[8]){try{const url=new URL(match[8]);if(url.protocol==="https:"||url.protocol==="http:"){el=document.createElement("a");el.textContent=match[7];el.href=url.href;el.target="_blank";el.rel="noopener noreferrer";}}catch{}}
    parent.appendChild(el||document.createTextNode(match[0]));last=pattern.lastIndex;
  }
  if(last<text.length)parent.appendChild(document.createTextNode(text.slice(last)));
}
function renderMarkdown(container,text){
  const lines=String(text||"").replace(/\\r\\n?/g,"\\n").split("\\n");let list=null,listType="";
  const closeList=()=>{list=null;listType="";};
  for(const raw of lines){
    const line=raw.trim();
    if(!line){closeList();continue;}
    const heading=line.match(/^(#{1,3})\\s+(.+)$/);
    const bullet=line.match(/^[-*+]\\s+(.+)$/);
    const numbered=line.match(/^\\d+[.)]\\s+(.+)$/);
    if(heading){closeList();const h=document.createElement("strong");h.className="ai-response-heading";appendInline(h,heading[2]);container.appendChild(h);continue;}
    if(bullet||numbered){
      const type=bullet?"ul":"ol";
      if(!list||listType!==type){closeList();list=document.createElement(type);container.appendChild(list);listType=type;}
      const item=document.createElement("li");appendInline(item,(bullet||numbered)[1]);list.appendChild(item);continue;
    }
    closeList();const paragraph=document.createElement("p");appendInline(paragraph,line);container.appendChild(paragraph);
  }
}
function bubble(text,who,image){const node=document.createElement("div");node.className="ai-bubble "+who;if(who==="assistant")renderMarkdown(node,text);else node.textContent=text;if(image){const img=document.createElement("img");img.src=image;img.alt="Image attached to customer message";node.appendChild(img);}log.appendChild(node);log.scrollTop=log.scrollHeight;}
function clearImage(){imageData="";imageName="";fileInput.value="";cameraInput.value="";preview.replaceChildren();preview.hidden=true;}
function canvasBlob(canvas,type,quality){return new Promise(resolve=>canvas.toBlob(resolve,type,quality));}
async function prepareImage(file){
  if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Choose a JPEG, PNG or WebP image.");
  if(file.size>16*1024*1024)throw new Error("That photo is too large to process. Choose an image under 16 MB.");
  if(!("createImageBitmap" in window)) {
    if(file.size>4*1024*1024)throw new Error("This browser cannot resize the photo. Choose an image under 4 MB.");
    return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||""));reader.onerror=()=>reject(new Error("The image could not be read. Try another photo."));reader.readAsDataURL(file);});
  }
  const bitmap=await createImageBitmap(file);
  const scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement("canvas");
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const context=canvas.getContext("2d");
  if(!context){bitmap.close();throw new Error("This browser could not prepare the photo. Please try another image.");}
  context.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
  let blob=await canvasBlob(canvas,"image/jpeg",0.84);
  for(const quality of [0.72,0.60,0.48]){
    if(blob&&blob.size<=4*1024*1024)break;
    blob=await canvasBlob(canvas,"image/jpeg",quality);
  }
  if(!blob||blob.size>4*1024*1024)throw new Error("The photo could not be reduced below 4 MB. Try a smaller image.");
  return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||""));reader.onerror=()=>reject(new Error("The photo could not be read. Try again."));reader.readAsDataURL(blob);});
}
async function selectImage(file){
  clearImage();if(!file)return;
  status.textContent="Preparing your photo…";
  try{
    imageData=await prepareImage(file);imageName=(file.name||"camera-photo.jpg").slice(0,120);
    const img=document.createElement("img");img.src=imageData;img.alt="Selected photo preview";
    const label=document.createElement("span");label.textContent=imageName;
    const remove=document.createElement("button");remove.type="button";remove.textContent="Remove photo";remove.addEventListener("click",()=>{clearImage();status.textContent="Photo removed.";});
    preview.replaceChildren(img,label,remove);preview.hidden=false;status.textContent="Photo ready. Add a question or send it for analysis.";
  }catch(error){clearImage();status.textContent=error instanceof Error?error.message:"The photo could not be prepared.";}
}
fileInput.addEventListener("change",()=>selectImage(fileInput.files&&fileInput.files[0]));
cameraInput.addEventListener("change",()=>selectImage(cameraInput.files&&cameraInput.files[0]));
form.addEventListener("submit",async event=>{
  event.preventDefault();const message=input.value.trim();
  if(!message&&!imageData){status.textContent="Enter a message, choose a photo or take a new photo.";return;}
  send.disabled=true;status.textContent=imageData?"STARLINK AI is analysing your photo…":"STARLINK AI is preparing a response…";
  const sentImage=imageData;bubble(message||(sentImage?"Please analyse this image.":""),"user",sentImage);
  const payload={tenant_slug:"starlink-masters",message,conversation_id:conversationId||undefined,image:sentImage||undefined,image_name:imageName||undefined};
  input.value="";clearImage();
  try{
    const response=await fetch(API,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});
    const data=await response.json();
    if(!response.ok||!data.ok||!(typeof data.answer==="string"&&data.answer.trim()))throw new Error(data.error||"The assistant could not respond. Please try again.");
    conversationId=data.conversation_id||conversationId;try{localStorage.setItem("starlink_ai_public_conversation",conversationId);}catch{}
    bubble(data.answer,"assistant");status.textContent=data.lead_captured?"Your enquiry has been saved for our team.":"";
  }catch(error){
    bubble(error instanceof Error?error.message:"Connection error. Please try again.","assistant");
    status.textContent="Your message was not analysed successfully. You can retry with the same photo or contact us on WhatsApp.";
  }finally{send.disabled=false;input.focus();}
});
})();