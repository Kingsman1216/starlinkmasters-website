const API_BASE="https://starlink-masters-api.oderajo.workers.dev";
let products=[
{name:"AI & Web Development",type:"Flagship programme",desc:"Build websites, understand modern AI tools and develop practical front-end and web publishing skills.",meta:"Web • AI • Programming",art:"art-ai",symbol:"</>"},
{name:"Computer Literacy",type:"Digital foundations",desc:"Develop confidence using computers, managing files, working online and completing everyday digital tasks.",meta:"Computer skills • Internet • Safety",art:"art-computer",symbol:"⌘"},
{name:"Data Analysis Foundations",type:"Professional skills",desc:"Learn to prepare, explore, interpret and communicate data through structured practical exercises.",meta:"Data • Analysis • Visualisation",art:"art-data",symbol:"◒"},
{name:"Excel for Work & Business",type:"Workplace productivity",desc:"Use spreadsheets, formulas, functions, charts and practical business reports to make better decisions.",meta:"Spreadsheets • Formulas • Reporting",art:"art-excel",symbol:"▦"}
];
const $=selector=>document.querySelector(selector);
const make=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node};
const grid=$("#products"),search=$("#search");
function renderProducts(query=""){
  grid.replaceChildren();
  const matches=products.map((item,index)=>({...item,index})).filter(item=>(item.name+" "+item.type+" "+item.desc+" "+item.meta).toLowerCase().includes(query.toLowerCase()));
  if(!matches.length){grid.append(make("p","empty-state","No matching courses. Try another search."));return}
  matches.forEach(item=>{
    const card=make("article","product-card");
    const art=make("div","course-art "+item.art);
    art.append(make("span","art-code",item.symbol),make("span","art-orbit"),make("i","art-spark"));
    const body=make("div","product-card-body");
    const top=make("div","product-top");
    top.append(make("span","course-index",String(item.index+1).padStart(2,"0")),make("span","tag",item.type));
    body.append(top,make("h3","",item.name),make("p","product-description",item.desc),make("p","product-meta",item.meta));
    const action=make("button","product-button","Explore this course");
    action.type="button";
    action.addEventListener("click",()=>{
      $("#course").value=item.name;
      history.replaceState(null,"","?course="+encodeURIComponent(item.name)+"#mpesa-checkout");
      $("#mpesa-checkout").scrollIntoView({behavior:"smooth"});
      $("#course").focus({preventScroll:true});
    });
    body.append(action);card.append(art,body);grid.append(card);
  });
}
search.addEventListener("input",event=>renderProducts(event.target.value));
renderProducts();
$("#year").textContent=new Date().getFullYear();

$("#copyTill").addEventListener("click",async()=>{
  const button=$("#copyTill");
  try{await navigator.clipboard.writeText("9444009");button.textContent="Copied to clipboard"}
  catch{button.textContent="Till number: 9444009"}
  window.setTimeout(()=>button.textContent="Copy Till number",2200);
});

const checkoutForm=$("#checkoutForm"),checkoutButton=$("#checkoutButton"),checkoutResult=$("#checkoutResult");
const requestedCourse=new URLSearchParams(location.search).get("course");
async function loadPublicCourseCatalogue(){
  try{
    const response=await fetch(API_BASE+"/api/courses",{cache:"no-store"});
    const data=await response.json();
    if(!response.ok||!Array.isArray(data.courses))throw new Error("Course catalogue unavailable");
    const existing=new Map(products.map(item=>[item.name,item]));
    products=data.courses.map((course,index)=>existing.has(course.course_name)
      ? {...existing.get(course.course_name),desc:course.description||existing.get(course.course_name).desc}
      : {name:course.course_name,type:"Academy programme",desc:course.description||"Practical learning designed to build useful skills.",meta:"Practical lessons • Self-paced learning",art:"art-course",symbol:"✦"});
    renderProducts(search.value);
    const select=$("#course"),previous=requestedCourse||select.value;
    select.replaceChildren();
    const placeholder=make("option");placeholder.value="";placeholder.disabled=true;placeholder.selected=true;placeholder.textContent="Select a learning path";select.append(placeholder);
    products.forEach(item=>{const option=make("option","",item.name);option.value=item.name;select.append(option)});
    if(products.some(item=>item.name===previous))select.value=previous;
    const count=document.querySelector(".course-count");if(count)count.textContent=String(products.length).padStart(2,"0")+" LEARNING PATHS";
  }catch(error){if(requestedCourse&&products.some(item=>item.name===requestedCourse))$("#course").value=requestedCourse}
}
loadPublicCourseCatalogue();
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function showCheckout(message,kind=""){checkoutResult.className="checkout-result"+(kind?" "+kind:"");checkoutResult.textContent=message}
checkoutForm.addEventListener("submit",async event=>{
  event.preventDefault();if(!checkoutForm.reportValidity())return;
  checkoutButton.disabled=true;checkoutButton.textContent="Sending request…";
  showCheckout("Contacting the STARLINK MASTERS M-Pesa service…","info");
  const phone=checkoutForm.phone.value.trim(),amount=Number(checkoutForm.amount.value),course=checkoutForm.course.value;
  try{
    const response=await fetch(API_BASE+"/api/stk-push",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({phone,amount,course})});
    const data=await response.json();
    if(!response.ok||!data.success)throw new Error(data.error||"The STK Push request could not be created.");
    showCheckout("STK Push request accepted. Order reference: "+data.orderId+". Checking payment status…","info");
    let latest=null;
    for(let attempt=0;attempt<30;attempt++){
      await sleep(2000);
      const statusResponse=await fetch(API_BASE+"/api/order-status?orderId="+encodeURIComponent(data.orderId)+"&phone="+encodeURIComponent(phone));
      const statusData=await statusResponse.json();
      if(!statusResponse.ok)throw new Error(statusData.error||"Could not retrieve the order status.");
      latest=statusData.order;
      if(["paid","failed","review","request_failed"].includes(latest.status))break;
    }
    if(!latest){showCheckout("Order created: "+data.orderId+". Save this reference and contact support if payment status remains unavailable.","warning");return}
    if(latest.status==="paid")showCheckout("Payment confirmed. M-Pesa receipt: "+(latest.mpesa_receipt||"not supplied")+". Verify your purchase in the learner portal.","success");
    else if(latest.status==="failed")showCheckout("M-Pesa payment failed: "+(latest.result_desc||"Safaricom did not complete the request.")+" Order: "+data.orderId,"error");
    else if(latest.status==="review")showCheckout("Payment needs manual review. Do not treat it as paid. Order: "+data.orderId,"warning");
    else if(latest.status==="request_failed")showCheckout("The STK request failed: "+(latest.result_desc||"Unknown request error")+". Order: "+data.orderId,"error");
    else showCheckout("The order is still pending. Save this order reference and check again later: "+data.orderId,"info");
  }catch(error){showCheckout(error.message||"An unexpected checkout error occurred.","error")}
  finally{checkoutButton.disabled=false;checkoutButton.textContent="Send M-Pesa STK Push"}
});

let deferredPrompt;
const installButton=$("#installBtn");
window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();deferredPrompt=event;installButton.classList.remove("hidden")});
installButton.addEventListener("click",async()=>{
  if(!deferredPrompt)return;
  deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;installButton.classList.add("hidden");
});
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("sw.js").catch(()=>{});

const learnerForm=$("#learnerForm"),learnerButton=$("#learnerButton"),learnerResult=$("#learnerResult"),dashboard=$("#learnerDashboard");
function showLearnerMessage(message,kind=""){learnerResult.className="portal-result"+(kind?" "+kind:"");learnerResult.textContent=message}
function inlineMarkdown(parent,value){
  const pattern=/\*\*(.+?)\*\*|`([^`]+)`/g;let last=0,match;
  while((match=pattern.exec(value))!==null){
    parent.append(document.createTextNode(value.slice(last,match.index)));
    const element=make(match[1]?"strong":"code","",match[1]||match[2]);parent.append(element);last=pattern.lastIndex;
  }
  parent.append(document.createTextNode(value.slice(last)));
}
function renderMarkdown(markdown){
  const root=make("div","lesson-rich-content"),lines=String(markdown||"").replace(/\r/g,"").split("\n");
  let list=null,listType="";
  const closeList=()=>{if(list){root.append(list);list=null;listType=""}};
  lines.forEach(raw=>{
    const line=raw.trim();if(!line){closeList();return}
    const heading=line.match(/^(#{1,3})\s+(.+)$/),bullet=line.match(/^[-*]\s+(.+)$/),numbered=line.match(/^\d+[.)]\s+(.+)$/);
    if(heading){closeList();const h=make("h"+(Number(heading[1].length)+2));inlineMarkdown(h,heading[2]);root.append(h)}
    else if(bullet||numbered){
      const type=bullet?"ul":"ol";if(!list||listType!==type){closeList();list=make(type);listType=type}
      const li=make("li");inlineMarkdown(li,(bullet||numbered)[1]);list.append(li);
    }else{closeList();const p=make("p");inlineMarkdown(p,line);root.append(p)}
  });
  closeList();return root;
}
function progressFor(lessons){return lessons.length?Math.round(lessons.filter(item=>Number(item.completed)===1).length/lessons.length*100):0}
function updateCourseProgress(card,lessons){
  const percent=progressFor(lessons);
  const bar=card.querySelector(".progress-fill"),value=card.querySelector(".progress-value"),label=card.querySelector(".progress-caption");
  if(bar)bar.style.width=percent+"%";if(value)value.textContent=percent+"%";if(label)label.textContent=lessons.filter(item=>Number(item.completed)===1).length+" of "+lessons.length+" lessons completed";
}
function renderLearnerDashboard(data,phone,receipt){
  dashboard.replaceChildren();dashboard.classList.remove("hidden");learnerResult.classList.add("hidden");
  const courses=Array.isArray(data.enrollments)?data.enrollments:[];
  const head=make("div","dashboard-welcome");
  const welcome=make("div");
  welcome.append(make("div","eyebrow","YOUR LEARNING SPACE"),make("h2","","Welcome back"),make("p","", "Verified learner • "+data.learner.phone));
  head.append(welcome,make("span","active-count",courses.length+" active course"+(courses.length===1?"":"s")));
  dashboard.append(head);
  if(!courses.length){dashboard.append(make("p","empty-state","No active course enrolments were found for this payment."));return}
  const courseGrid=make("div","learner-course-grid");
  courses.forEach((course,index)=>{
    const card=make("article","learner-course-card");
    const cardTop=make("div","learner-card-top");
    cardTop.append(make("span","course-index",String(index+1).padStart(2,"0")),make("span","status-pill","Enrolment active"));
    card.append(cardTop,make("h3","",course.courseName),make("p","course-card-subtitle",course.courseName==="AI & Web Development"?"Build, practise and publish for the web.":course.courseName==="Computer Literacy"?"Develop confident everyday digital skills.":course.courseName==="Excel for Work & Business"?"Turn spreadsheet data into useful decisions.":"Learn to prepare and communicate data."));
    const progress=make("div","progress-block");
    const row=make("div","progress-row");row.append(make("span","progress-caption","Loading course progress…"),make("strong","progress-value","—"));
    const track=make("div","progress-track");track.append(make("span","progress-fill"));
    progress.append(row,track);card.append(progress);
    const button=make("button","open-course-button","Open learning space");button.type="button";
    button.addEventListener("click",()=>openCourse(course,card,phone,receipt,button));
    card.append(button);courseGrid.append(card);
    fetch(API_BASE+"/api/course-lessons",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({phone,receipt,courseName:course.courseName})})
      .then(async response=>{const payload=await response.json();if(response.ok&&Array.isArray(payload.lessons))updateCourseProgress(card,payload.lessons)})
      .catch(()=>{const caption=card.querySelector(".progress-caption");if(caption)caption.textContent="Open the course to load your progress"});
  });
  dashboard.append(courseGrid);
}

async function loadAssessmentPanel(area,course,phone,receipt){
  area.replaceChildren();
  const panel=make("section","assessment-panel");
  panel.append(make("div","eyebrow","COURSE COMPLETION"),make("h3","","Final course assessment"),make("p","","Complete this assessment to qualify for your STARLINK MASTERS Academy certificate."));
  const loading=make("p","assessment-status","Preparing your assessment…");panel.append(loading);area.append(panel);
  try{
    const response=await fetch(API_BASE+"/api/course-assessment",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({phone,receipt,courseName:course.courseName})});
    const data=await response.json();if(!response.ok)throw new Error(data.error||"The assessment could not be loaded.");
    if(data.alreadyCertified&&data.certificate){
      panel.replaceChildren(make("div","eyebrow","CERTIFICATE ISSUED"),make("h3","","You have completed this course"),make("p","","Your certificate is ready."));
      const link=make("a","primary-button","View and download certificate →");link.href="certificate.html?id="+encodeURIComponent(data.certificate.certificate_id);panel.append(link);return;
    }
    panel.replaceChildren(make("div","eyebrow","FINAL ASSESSMENT"),make("h3","","Show what you have learned"),make("p","","Pass mark: "+data.passMark+"% • "+data.questionCount+" questions"));
    const form=make("form","assessment-form");
    const nameField=make("div","field");nameField.append(make("label","","FULL NAME AS IT SHOULD APPEAR ON YOUR CERTIFICATE"));
    const nameInput=make("input");nameInput.type="text";nameInput.name="learnerName";nameInput.required=true;nameInput.minLength=3;nameInput.maxLength=100;nameInput.autocomplete="name";nameInput.placeholder="Enter your full name";nameField.append(nameInput);form.append(nameField);
    (data.questions||[]).forEach((question,index)=>{
      const field=make("fieldset","assessment-question");field.append(make("legend","",String(index+1)+". "+question.question));
      question.options.forEach((option,optionIndex)=>{
        const label=make("label","assessment-option");const radio=make("input");radio.type="radio";radio.name=question.id;radio.value=String(optionIndex);radio.required=optionIndex===0;label.append(radio,make("span","",option));field.append(label);
      });
      form.append(field);
    });
    const submit=make("button","primary-button","Submit final assessment →");submit.type="submit";form.append(submit);
    const result=make("div","assessment-status");form.append(result);
    form.addEventListener("submit",async event=>{
      event.preventDefault();if(!form.reportValidity())return;
      const answers={};(data.questions||[]).forEach(question=>{const selected=form.querySelector('input[name="'+question.id+'"]:checked');if(selected)answers[question.id]=Number(selected.value)});
      submit.disabled=true;submit.textContent="Marking your assessment…";result.textContent="";
      try{
        const submitted=await fetch(API_BASE+"/api/course-assessment/submit",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({phone,receipt,courseName:course.courseName,learnerName:nameInput.value,answers})});
        const outcome=await submitted.json();if(!submitted.ok)throw new Error(outcome.error||"Assessment submission failed.");
        if(outcome.passed&&outcome.certificate){
          panel.replaceChildren(make("div","eyebrow","ASSESSMENT PASSED"),make("h3","","Congratulations, "+outcome.certificate.learner_name+"!"),make("p","","You achieved "+outcome.score+"%. Your course certificate has been issued."));
          const link=make("a","primary-button","View and download certificate →");link.href="certificate.html?id="+encodeURIComponent(outcome.certificate.certificate_id);panel.append(link);
        }else{
          result.className="assessment-status error";result.textContent="You scored "+outcome.score+"%. The pass mark is "+outcome.passMark+"%. Review the course lessons and try again.";
          submit.disabled=false;submit.textContent="Try assessment again";
        }
      }catch(error){result.className="assessment-status error";result.textContent=error.message||"Assessment could not be submitted.";submit.disabled=false;submit.textContent="Submit final assessment →"}
    });
    panel.append(form);
  }catch(error){panel.replaceChildren(make("div","eyebrow","ASSESSMENT"),make("h3","","Not ready yet"),make("p","assessment-status error",error.message||"The assessment could not be loaded."))}
}

async function openCourse(course,card,phone,receipt,button){
  const existing=card.querySelector(".course-workspace");
  if(existing){existing.remove();button.textContent="Open learning space";return}
  button.disabled=true;button.textContent="Loading course…";
  try{
    const response=await fetch(API_BASE+"/api/course-lessons",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({phone,receipt,courseName:course.courseName})});
    const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not load course lessons.");
    const lessons=Array.isArray(data.lessons)?data.lessons:[];
    updateCourseProgress(card,lessons);
    const workspace=make("section","course-workspace");
    const workspaceHead=make("div","workspace-heading");
    workspaceHead.append(make("div","eyebrow","COURSE CONTENT"),make("h3","",course.courseName),make("p","",lessons.length+" published lesson"+(lessons.length===1?"":"s")+" • Your progress is saved as you complete lessons."));
    workspace.append(workspaceHead);
    if(!lessons.length){workspace.append(make("div","empty-state","Your enrolment is active. Course lessons are being prepared and will appear here when published."));card.append(workspace);button.textContent="Close learning space";return}
    const groups=[];
    lessons.forEach((lesson,index)=>{
      let group=groups.find(item=>item.title===lesson.module_title);
      if(!group){group={title:lesson.module_title,lessons:[]};groups.push(group)}
      group.lessons.push({...lesson,_index:index});
    });
    const layout=make("div","lesson-layout"),sidebar=make("aside","lesson-sidebar"),main=make("article","lesson-main");
    sidebar.append(make("h4","","Course curriculum"));
    const lessonButtons=[];
    const selectLesson=index=>{
      const lesson=lessons[index];lessonButtons.forEach((item,i)=>{item.classList.toggle("selected",i===index);item.setAttribute("aria-current",i===index?"step":"false")});
      fetch(API_BASE+"/api/lesson-access",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({phone,receipt,courseName:course.courseName,lessonId:lesson.lesson_id})}).catch(()=>{});
      main.replaceChildren();
      const top=make("div","lesson-main-top");
      top.append(make("span","lesson-kicker",lesson.module_title),make("span","lesson-counter","Lesson "+(index+1)+" of "+lessons.length));
      main.append(top,make("h2","",lesson.lesson_title));
      const content=renderMarkdown(lesson.content_markdown);content.classList.add("lesson-body");main.append(content);
      const completeRow=make("div","lesson-complete-row");
      const completeLabel=make("label","complete-control");
      const checkbox=document.createElement("input");checkbox.type="checkbox";checkbox.checked=Number(lesson.completed)===1;
      completeLabel.append(checkbox,make("span","","I have completed this lesson"));
      const saveState=make("span","save-state",checkbox.checked?"Progress saved":"Not yet completed");
      checkbox.addEventListener("change",async()=>{
        checkbox.disabled=true;saveState.textContent="Saving progress…";
        try{
          const result=await fetch(API_BASE+"/api/lesson-progress",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({phone,receipt,courseName:course.courseName,lessonId:lesson.lesson_id,completed:checkbox.checked})});
          const payload=await result.json();if(!result.ok)throw new Error(payload.error||"Progress could not be saved.");
          lesson.completed=checkbox.checked?1:0;saveState.textContent="Progress saved";updateCourseProgress(card,lessons);refreshAssessment();
        }catch(error){checkbox.checked=!checkbox.checked;saveState.textContent="Could not save";window.alert(error.message||"Progress could not be saved.")}
        finally{checkbox.disabled=false}
      });
      completeRow.append(completeLabel,saveState);main.append(completeRow);
      const nav=make("div","lesson-navigation");
      const previous=make("button","secondary-button","← Previous lesson");previous.type="button";previous.disabled=index===0;previous.addEventListener("click",()=>selectLesson(index-1));
      const next=make("button","primary-button",index===lessons.length-1?"Back to course top":"Next lesson →");next.type="button";next.addEventListener("click",()=>{if(index<lessons.length-1){selectLesson(index+1);main.scrollIntoView({behavior:"smooth",block:"start"})}else{workspace.scrollIntoView({behavior:"smooth",block:"start"})}});
      nav.append(previous,next);main.append(nav);
    };
    groups.forEach(group=>{
      const module=make("div","module-group");module.append(make("h5","",group.title));
      group.lessons.forEach(lesson=>{
        const item=make("button","lesson-nav-item");
        item.type="button";item.append(make("span","lesson-nav-number",String(lesson._index+1).padStart(2,"0")),make("span","lesson-nav-title",lesson.lesson_title));
        if(Number(lesson.completed)===1)item.append(make("span","lesson-done","✓"));
        item.addEventListener("click",()=>selectLesson(lesson._index));lessonButtons[lesson._index]=item;module.append(item);
      });
      sidebar.append(module);
    });
    layout.append(sidebar,main);workspace.append(layout);
    const assessmentArea=make("div","assessment-area");workspace.append(assessmentArea);
    const refreshAssessment=()=>{
      const allComplete=lessons.length>0&&lessons.every(item=>Number(item.completed)===1);
      assessmentArea.replaceChildren();
      if(allComplete){
        const assessmentButton=make("button","primary-button","Take final assessment →");assessmentButton.type="button";
        assessmentButton.addEventListener("click",()=>loadAssessmentPanel(assessmentArea,course,phone,receipt));
        assessmentArea.append(assessmentButton);
      }
    };
    card.append(workspace);selectLesson(0);refreshAssessment();button.textContent="Close learning space";
  }catch(error){window.alert(error.message||"Unable to load course lessons.");button.textContent="Open learning space"}
  finally{button.disabled=false}
}
learnerForm.addEventListener("submit",async event=>{
  event.preventDefault();if(!learnerForm.reportValidity())return;
  learnerButton.disabled=true;learnerButton.textContent="Verifying purchase…";
  showLearnerMessage("Checking your payment and active enrolments…","info");dashboard.classList.add("hidden");
  const phone=learnerForm.phone.value.trim(),receipt=learnerForm.receipt.value.trim().toUpperCase();
  try{
    const response=await fetch(API_BASE+"/api/learner-access",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({phone,receipt})});
    const data=await response.json();if(!response.ok)throw new Error(data.error||"We could not verify this purchase.");
    renderLearnerDashboard(data,phone,receipt);
  }catch(error){showLearnerMessage(error.message||"An unexpected verification error occurred.","error")}
  finally{learnerButton.disabled=false;learnerButton.textContent="Verify and access my course"}
});
