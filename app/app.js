const products=[{name:"AI & Web Development",type:"Flagship course",desc:"A practical introduction to artificial intelligence concepts and building for the web. Ask about the current course intake and learning format.",cta:"Enquire about enrolment"},{name:"Computer Literacy",type:"Digital skills",desc:"Build confidence with everyday computer use, files, internet tools and essential productivity skills.",cta:"Enquire about classes"},{name:"Excel for Work & Business",type:"Productivity",desc:"Learn spreadsheet skills for organising information, calculations, reporting and everyday business tasks.",cta:"Request course details"},{name:"Data Analysis Foundations",type:"Professional skills",desc:"Explore practical data handling and analysis workflows using common tools and structured exercises.",cta:"Request course details"},{name:"Digital Learning Resources",type:"Coming soon",desc:"Downloadable study notes, templates and guided practice materials are being prepared for the store.",cta:"Join the interest list"}];
const grid=document.querySelector("#products"),search=document.querySelector("#search");
function render(q=""){const items=products.filter(p=>(p.name+" "+p.type+" "+p.desc).toLowerCase().includes(q.toLowerCase()));grid.innerHTML=items.length?items.map(p=>{const purchasable=["AI & Web Development","Computer Literacy","Excel for Work & Business","Data Analysis Foundations"].includes(p.name);const msg=encodeURIComponent("Hello STARLINK MASTERS. I would like details about: "+p.name+". Please share the enrolment process, price and next steps.");return '<article class="product"><span class="tag">'+p.type+'</span><h3>'+p.name+'</h3><p>'+p.desc+'</p>'+(purchasable?'<button type="button" data-course="'+p.name+'">Enrol / pay online</button>':'<button type="button" data-link="https://wa.me/254718905020?text='+msg+'">'+p.cta+'</button>')+'</article>'}).join(""):'<p>No matching learning options. Try another search.';grid.querySelectorAll("button[data-link]").forEach(b=>b.addEventListener("click",()=>window.open(b.dataset.link,"_blank","noopener")));grid.querySelectorAll("button[data-course]").forEach(b=>b.addEventListener("click",()=>{const select=document.querySelector("#course");select.value=b.dataset.course;history.replaceState(null,"", "?course="+encodeURIComponent(b.dataset.course)+"#mpesa-checkout");document.querySelector("#mpesa-checkout").scrollIntoView({behavior:"smooth"});select.focus()}))}
search.addEventListener("input",e=>render(e.target.value));render();document.querySelector("#year").textContent=new Date().getFullYear();
document.querySelector("#copyTill").addEventListener("click",async()=>{try{await navigator.clipboard.writeText("9444009");document.querySelector("#copyTill").textContent="Copied"}catch{document.querySelector("#copyTill").textContent="Till: 9444009"}});
const checkoutForm=document.querySelector("#checkoutForm"),checkoutButton=document.querySelector("#checkoutButton"),checkoutResult=document.querySelector("#checkoutResult");
const API_BASE="https://starlink-masters-api.oderajo.workers.dev";
const requestedCourse=new URLSearchParams(window.location.search).get("course");
if(requestedCourse&&Array.from(document.querySelector("#course").options).some(option=>option.value===requestedCourse)){
  document.querySelector("#course").value=requestedCourse;
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function showResult(message,kind=""){checkoutResult.className="checkout-result"+(kind?" "+kind:"");checkoutResult.textContent=message}
checkoutForm.addEventListener("submit",async event=>{event.preventDefault();if(!checkoutForm.reportValidity())return;checkoutButton.disabled=true;checkoutButton.textContent="Sending request…";showResult("Contacting the STARLINK MASTERS M-Pesa API…");
const phone=checkoutForm.phone.value.trim(),amount=Number(checkoutForm.amount.value),course=checkoutForm.course.value;
try{
const response=await fetch(API_BASE+"/api/stk-push",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({phone,amount,course})});
const data=await response.json();if(!response.ok||!data.success)throw new Error(data.error||"The STK Push request could not be created.");
showResult("STK Push request accepted. Order: "+data.orderId+". Checking payment status…","info");
let latest=null;
for(let attempt=0;attempt<30;attempt++){
await sleep(2000);
const statusResponse=await fetch(API_BASE+"/api/order-status?orderId="+encodeURIComponent(data.orderId)+"&phone="+encodeURIComponent(phone));
const statusData=await statusResponse.json();if(!statusResponse.ok)throw new Error(statusData.error||"Could not retrieve the order status.");
latest=statusData.order;
if(["paid","failed","review","request_failed"].includes(latest.status))break;
}
if(!latest){showResult("Order created: "+data.orderId+". The status check did not return an order. Contact support with this order ID.","warning");return}
if(latest.status==="paid"){showResult("Payment confirmed. M-Pesa receipt: "+(latest.mpesa_receipt||"not supplied")+"","success")}
else if(latest.status==="failed"){showResult("M-Pesa payment failed: "+(latest.result_desc||"Safaricom did not complete the request.")+" Order: "+data.orderId,"error")}
else if(latest.status==="review"){showResult("Payment needs manual review. Do not treat it as paid. Order: "+data.orderId,"warning")}
else if(latest.status==="request_failed"){showResult("The STK request failed: "+(latest.result_desc||"Unknown request error")+". Order: "+data.orderId,"error")}
else{showResult("The order is still pending. Save this order ID and check again later: "+data.orderId,"info")}
}catch(error){showResult(error.message||"An unexpected checkout error occurred.","error")}
finally{checkoutButton.disabled=false;checkoutButton.textContent="Send M-Pesa STK Push"}
});
let deferredPrompt;const installBtn=document.querySelector("#installBtn");window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;installBtn.classList.remove("hidden")});installBtn.addEventListener("click",async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;installBtn.classList.add("hidden")});if("serviceWorker"in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("sw.js").catch(()=>{});

const learnerForm=document.querySelector("#learnerForm");
const learnerButton=document.querySelector("#learnerButton");
const learnerResult=document.querySelector("#learnerResult");
function showLearnerResult(message,kind=""){learnerResult.className="portal-result"+(kind?" "+kind:"");learnerResult.textContent=message}
function renderLessonMarkdown(markdown){
  const container=document.createElement("div");
  container.className="lesson-rich-content";
  const lines=String(markdown||"").replace(/\r/g,"").split("\n");
  let list=null;
  let listType="";
  const closeList=()=>{if(list){container.append(list);list=null;listType=""}};
  const addInline=(parent,value)=>{
    const pattern=/\*\*(.+?)\*\*|`([^`]+)`/g;
    let last=0,match;
    while((match=pattern.exec(value))!==null){
      parent.append(document.createTextNode(value.slice(last,match.index)));
      const node=document.createElement(match[1]?"strong":"code");
      node.textContent=match[1]||match[2];
      parent.append(node);
      last=pattern.lastIndex;
    }
    parent.append(document.createTextNode(value.slice(last)));
  };
  for(const raw of lines){
    const line=raw.trim();
    if(!line){closeList();continue}
    const heading=line.match(/^(#{1,3})\s+(.+)$/);
    const bullet=line.match(/^[-*]\s+(.+)$/);
    const numbered=line.match(/^\d+[.)]\s+(.+)$/);
    if(heading){
      closeList();
      const h=document.createElement("h"+Math.min(6,Number(heading[1].length)+3));
      addInline(h,heading[2]);container.append(h);
    }else if(bullet||numbered){
      const type=bullet?"ul":"ol";
      if(!list||listType!==type){closeList();list=document.createElement(type);listType=type}
      const li=document.createElement("li");addInline(li,(bullet||numbered)[1]);list.append(li);
    }else{
      closeList();
      const p=document.createElement("p");addInline(p,line);container.append(p);
    }
  }
  closeList();
  return container;
}
function renderLearnerDashboard(data, phone, receipt){
  learnerResult.className="portal-result success";
  learnerResult.replaceChildren();
  const title=document.createElement("h3");
  title.textContent="Your learning dashboard";
  const summary=document.createElement("p");
  const courses=Array.isArray(data.enrollments)?data.enrollments:[];
  summary.textContent="Verified learner: "+data.learner.phone+" • "+courses.length+" active course"+(courses.length===1?"":"s");
  const list=document.createElement("div");
  list.className="learner-course-list";
  courses.forEach(course=>{
    const card=document.createElement("article");
    card.className="learner-course";
    const heading=document.createElement("h4");
    heading.textContent=course.courseName;
    const status=document.createElement("p");
    status.className="course-status";
    status.textContent="Enrolment: "+course.status;
    const lesson=document.createElement("p");
    lesson.className="lesson-status";
    lesson.textContent=course.contentStatus==="pending_materials"
      ?"Lessons are being prepared. Your enrolment is active; course content will appear here when published."
      :"Your enrolment is active. Lesson access will be enabled when the course content is published.";
    const label=document.createElement("span");
    label.className="locked-label";
    label.textContent="Lessons not yet published";
    const openButton=document.createElement("button");
    openButton.type="button";
    openButton.className="open-course-button";
    openButton.textContent="Open course";
    openButton.addEventListener("click",()=>openCourseLessons(course.courseName,card,phone,receipt,openButton));
    card.append(heading,status,lesson,label,openButton);
    list.append(card);
  });
  learnerResult.append(title,summary,list);
}
async function openCourseLessons(courseName,card,phone,receipt,button){
  const existing=card.querySelector(".course-lessons");
  if(existing){existing.remove();button.textContent="Open course";return}
  button.disabled=true;
  button.textContent="Loading lessons…";
  try{
    const response=await fetch(API_BASE+"/api/course-lessons",{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({phone,receipt,courseName})
    });
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||"Could not load course lessons.");
    card.querySelector(".lesson-status")?.remove();
    card.querySelector(".locked-label")?.remove();
    const panel=document.createElement("section");
    panel.className="course-lessons";
    const heading=document.createElement("h5");
    heading.textContent="Course lessons";
    panel.append(heading);
    if(!data.lessons.length){
      const empty=document.createElement("p");
      empty.textContent="No lessons have been published for this course yet. Your enrolment remains active.";
      panel.append(empty);
    }
    data.lessons.forEach(lesson=>{
      const item=document.createElement("article");
      item.className="course-lesson";
      const title=document.createElement("h6");
      title.textContent=lesson.lesson_order+". "+lesson.lesson_title;
      const module=document.createElement("p");
      module.className="lesson-module";
      module.textContent=lesson.module_title;
      const content=renderLessonMarkdown(lesson.content_markdown);
      content.classList.add("lesson-content");
      const label=document.createElement("label");
      label.className="lesson-complete-label";
      const checkbox=document.createElement("input");
      checkbox.type="checkbox";
      checkbox.checked=Number(lesson.completed)===1;
      const labelText=document.createElement("span");
      labelText.textContent="Mark lesson as complete";
      checkbox.addEventListener("change",async()=>{
        checkbox.disabled=true;
        try{
          const progressResponse=await fetch(API_BASE+"/api/lesson-progress",{
            method:"POST",headers:{"Content-Type":"application/json"},
            body:JSON.stringify({phone,receipt,courseName,lessonId:lesson.lesson_id,completed:checkbox.checked})
          });
          const progressData=await progressResponse.json();
          if(!progressResponse.ok)throw new Error(progressData.error||"Progress could not be saved.");
          lesson.completed=checkbox.checked?1:0;
        }catch(error){
          checkbox.checked=!checkbox.checked;
          window.alert(error.message||"Progress could not be saved.");
        }finally{checkbox.disabled=false}
      });
      label.append(checkbox,labelText);
      item.append(module,title,content,label);
      panel.append(item);
    });
    card.append(panel);
    button.textContent="Close lessons";
  }catch(error){
    window.alert(error.message||"Unable to load lessons.");
    button.textContent="Open course";
  }finally{button.disabled=false}
}
learnerForm.addEventListener("submit",async event=>{
  event.preventDefault();
  if(!learnerForm.reportValidity())return;
  learnerButton.disabled=true;
  learnerButton.textContent="Verifying purchase…";
  showLearnerResult("Checking your payment and enrolments…","info");
  const phone=learnerForm.phone.value.trim();
  const receipt=learnerForm.receipt.value.trim().toUpperCase();
  try{
    const response=await fetch(API_BASE+"/api/learner-access",{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({phone,receipt})
    });
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||"We could not verify this purchase.");
    renderLearnerDashboard(data,phone,receipt);
  }catch(error){
    showLearnerResult(error.message||"An unexpected verification error occurred.","error");
  }finally{
    learnerButton.disabled=false;
    learnerButton.textContent="Verify and view my courses";
  }
});
