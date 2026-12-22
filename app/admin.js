const API="https://starlink-masters-api.oderajo.workers.dev";
const $=s=>document.querySelector(s),fmt=n=>"KSh "+Number(n||0).toLocaleString("en-KE",{maximumFractionDigits:0});
let token=sessionStorage.getItem("sma_admin_token")||"",records=[],currentAdmin=null,academicCourses=[];
function message(el,text){$(el).textContent=text||""}
function validPassword(p){return p.length>=8&&p.length<=128&&/[A-Z]/.test(p)&&/[a-z]/.test(p)&&/[0-9]/.test(p)&&/[^A-Za-z0-9\s]/.test(p)}
function checkPassword(p,confirm){if(!validPassword(p))throw new Error("Password must be 8–128 characters and include uppercase, lowercase, a digit and a special character.");if(p!==confirm)throw new Error("The password and confirmation do not match.");}
function cell(row,value){const td=document.createElement("td");td.textContent=value??"—";row.append(td);return td}
function pill(row,value){const td=document.createElement("td"),span=document.createElement("span");span.className="pill "+String(value||"").toLowerCase().replace(/[^a-z_]/g,"");span.textContent=value||"—";td.append(span);row.append(td)}
function date(value){if(!value)return"—";const d=new Date(value.replace(" ","T")+"Z");return Number.isNaN(d.getTime())?value:d.toLocaleString("en-KE",{dateStyle:"medium",timeStyle:"short"})}
async function load(){
 let sessionVerified=false;
 const button=$("#refreshButton");button.disabled=true;message("#dashboardMessage","");
 try{
  // Verify the session and role before requesting or rendering any dashboard data.
  const meResponse=await fetch(API+"/api/admin/auth/me",{headers:{Authorization:"Bearer "+token},cache:"no-store"});
  if(!meResponse.ok)throw new Error(meResponse.status===401||meResponse.status===403?"Administrator session is invalid or role verification was denied. Please sign in again.":"Administrator role verification failed (HTTP "+meResponse.status+").");
  const meData=await meResponse.json(),admin=meData.admin;
  if(!admin||!admin.role||!["super_admin","finance_admin","academic_admin","support_admin","legacy"].includes(admin.role))throw new Error("Administrator role verification returned an unknown role. Dashboard access has been blocked.");
  currentAdmin=admin;
  sessionVerified=true;
  // Authentication is valid. Show the workspace before loading optional dashboard datasets,
  // so a finance/academic/report endpoint failure cannot masquerade as a logout.
  $("#loginPanel").classList.add("hidden");$("#dashboard").classList.remove("hidden");
  const dashboard=$("#dashboard");
  dashboard.classList.remove("role-super_admin","role-finance_admin","role-academic_admin","role-support_admin");
  dashboard.classList.add("role-"+admin.role);
  $("#adminIdentity").textContent="Signed in: "+(admin.name||admin.email)+" · "+admin.role.replace(/_/g," ");
  $("#adminManagement").hidden=admin.role!=="super_admin";
  $("#passwordPanel").hidden=admin.role==="legacy";
  $("#financePanel").hidden=!["finance_admin","super_admin"].includes(admin.role);
  $("#academicPanel").hidden=!["super_admin","academic_admin"].includes(admin.role);
  const workspaceTitles={super_admin:"Super Administrator Workspace",finance_admin:"Finance Operations Workspace",academic_admin:"Academic Administration Workspace",support_admin:"Learner Support Workspace",legacy:"Super Administrator Workspace"};
  $("#workspaceRoleTitle").textContent=workspaceTitles[admin.role]||"Administrator Workspace";
  // Reset labels before applying the current role, including when another admin signs in in the same tab.
  $("#studentRegisterPanel").querySelector("h2").textContent="Student and payment register";
  $("#studentRegisterPanel").querySelector(".panel-head p").textContent="Latest 250 payment records, including pending and failed transactions.";
  if(admin.role==="finance_admin"){
   $("#studentRegisterPanel").querySelector("h2").textContent="Finance transaction register";
   $("#studentRegisterPanel").querySelector(".panel-head p").textContent="Payment records are available in the Finance Operations reconciliation report.";
  }else if(admin.role==="academic_admin"){
   $("#studentRegisterPanel").querySelector("h2").textContent="Learner registry and academic progress";
   $("#studentRegisterPanel").querySelector(".panel-head p").textContent="Learner enrolments, lesson completion and certificate records.";
  }else if(admin.role==="support_admin"){
   $("#studentRegisterPanel").querySelector("h2").textContent="Learner support register";
   $("#studentRegisterPanel").querySelector(".panel-head p").textContent="Read-only learner access and progress information for support enquiries.";
  }
  if(admin.role==="super_admin")await loadAdmins();
  if(["super_admin","academic_admin"].includes(admin.role))await loadAcademicCourses();
  if(["finance_admin","super_admin"].includes(admin.role))await loadFinanceReport();
  $("#loginPanel").classList.add("hidden");$("#dashboard").classList.remove("hidden");
  // Finance users receive a dedicated finance workspace and do not fetch the shared academy dashboard.
  if(admin.role==="finance_admin")return;
  const days=$("#period").value,response=await fetch(API+"/api/admin/dashboard?days="+encodeURIComponent(days),{headers:{Authorization:"Bearer "+token},cache:"no-store"});
  const data=await response.json();if(!response.ok)throw new Error(data.error||"Dashboard request failed.");
  $("#loginPanel").classList.add("hidden");$("#dashboard").classList.remove("hidden");
  const s=data.summary||{};$("#paidStudents").textContent=Number(s.paid_students||0).toLocaleString("en-KE");
  $("#revenue").textContent=fmt(s.revenue);$("#enrolments").textContent=Number(s.active_enrollments||0).toLocaleString("en-KE");
  $("#activeLearners").textContent=Number(s.active_learners||0).toLocaleString("en-KE");
  $("#lessonAccesses").textContent=Number(s.lesson_accesses||0).toLocaleString("en-KE");
  $("#learnerLogins").textContent=Number(s.learner_logins||0).toLocaleString("en-KE");
  $("#updatedAt").textContent="Updated "+new Date(data.generatedAt).toLocaleString("en-KE")+" · "+(data.periodDays?data.periodDays+"-day view":"all-time view");
  const courses=$("#courseRows");courses.replaceChildren();
  (data.courses||[]).forEach(item=>{const tr=document.createElement("tr");cell(tr,item.course_name);cell(tr,item.paid_transactions);cell(tr,item.paid_students);cell(tr,fmt(item.revenue));cell(tr,item.active_enrollments);cell(tr,item.learners_with_lesson_access);courses.append(tr)});
  if(!courses.children.length){const tr=document.createElement("tr");cell(tr,"No course records for this period").colSpan=6;courses.append(tr)}
  records=data.students||[];renderStudents();
 }catch(e){
  const errorText=e.message||"Unable to load dashboard.";
  message("#dashboardMessage",errorText);
  if($("#loginPanel").classList.contains("hidden")===false)message("#loginMessage",errorText);
  // Only authentication/role-verification failures should end the session.
  // A failure in a secondary report endpoint must not send a signed-in admin back to login.
  if(!sessionVerified){
   $("#dashboard").classList.add("hidden");$("#loginPanel").classList.remove("hidden");
   if(/session is invalid|role verification/i.test(errorText)){sessionStorage.removeItem("sma_admin_token");token="";currentAdmin=null;}
  }
 }finally{button.disabled=false}
}
function renderStudents(){
 const query=$("#studentSearch").value.trim().toLowerCase(),body=$("#studentRows");body.replaceChildren();
 const filtered=records.filter(x=>[x.phone,x.course_name,x.mpesa_receipt,x.payment_status,x.enrollment_status].join(" ").toLowerCase().includes(query));
 filtered.forEach(x=>{
  const tr=document.createElement("tr");cell(tr,date(x.payment_date));cell(tr,x.phone);cell(tr,x.course_name);
  cell(tr,fmt(x.paid_amount??x.amount));pill(tr,x.payment_status);cell(tr,x.mpesa_receipt||"—");pill(tr,x.enrollment_status||"not enrolled");
  const progress=cell(tr,"");progress.className="progress";const label=document.createElement("span");label.textContent=Number(x.progress_percent||0)+"% ("+Number(x.completed_lessons||0)+"/"+Number(x.total_lessons||0)+")";
  const bar=document.createElement("div");bar.className="bar";const fill=document.createElement("i");fill.style.width=Math.min(100,Math.max(0,Number(x.progress_percent||0)))+"%";bar.append(fill);progress.append(label,bar);
  cell(tr,x.lesson_accesses||0);cell(tr,date(x.last_accessed));
  const certCell=document.createElement("td");
  if(x.certificate_id){
   if(x.certificate_revoked_at){const status=document.createElement("span");status.className="pill revoked";status.textContent="Revoked";certCell.append(status)}
   else{const link=document.createElement("a");link.href="certificate.html?id="+encodeURIComponent(x.certificate_id);link.target="_blank";link.rel="noopener";link.textContent="View / download";certCell.append(link);
    const revoke=document.createElement("button");revoke.type="button";revoke.className="danger small";revoke.textContent="Revoke";revoke.addEventListener("click",()=>revokeCertificate(x,revoke));certCell.append(document.createTextNode(" "),revoke)}
  }else{certCell.textContent="Not issued"}
  tr.append(certCell);body.append(tr)
 });
 if(!filtered.length){const tr=document.createElement("tr");cell(tr,"No matching payment records").colSpan=11;body.append(tr)}
}
async function revokeCertificate(record,button){
 const reason=window.prompt("Enter the documented reason for revoking "+(record.learner_name||record.phone)+"'s completion and certificate (10–500 characters):");
 if(reason===null)return;if(reason.trim().length<10){window.alert("Please provide a reason of at least 10 characters.");return}
 if(!window.confirm("This will revoke the certificate and clear the student's recorded lesson completions. Continue?"))return;
 button.disabled=true;
 try{const response=await fetch(API+"/api/admin/certificates/revoke",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({certificateId:record.certificate_id,reason})});
 const data=await response.json();if(!response.ok)throw new Error(data.error||"Revocation failed.");
 message("#dashboardMessage",data.message+" Reason recorded in the admin audit log.");await load();
 }catch(error){window.alert(error.message||"Could not revoke certificate.");button.disabled=false}
}
function exportCsv(){
 const cols=["phone","course_name","amount","paid_amount","payment_status","mpesa_receipt","enrollment_status","completed_lessons","total_lessons","progress_percent","lesson_accesses","last_accessed","certificate_id","learner_name","certificate_issued","certificate_revoked_at","certificate_revoked_reason"];
 const lines=[cols.join(","),...records.map(r=>cols.map(k=>'"'+String(r[k]??"").replace(/"/g,'""')+'"').join(","))];
 const blob=new Blob(["\uFEFF"+lines.join("\r\n")],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="starlink-masters-academy-report.csv";a.click();URL.revokeObjectURL(url);
}
$("#accountLoginForm").addEventListener("submit",async e=>{e.preventDefault();const b=$("#accountLoginButton");b.disabled=true;try{const r=await fetch(API+"/api/admin/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:$("#adminEmail").value,password:$("#adminPassword").value}),cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Sign-in failed.");token=d.token;sessionStorage.setItem("sma_admin_token",token);await load();}catch(x){message("#loginMessage",x.message)}finally{b.disabled=false}});
const bootstrapForm=$("#bootstrapForm");if(bootstrapForm)bootstrapForm.addEventListener("submit",async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{checkPassword($("#bootstrapPassword").value,$("#bootstrapPasswordConfirm").value);const r=await fetch(API+"/api/admin/auth/bootstrap",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+$("#bootstrapToken").value},body:JSON.stringify({email:"starlinkmasters@gmail.com",name:$("#bootstrapName").value,password:$("#bootstrapPassword").value})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Setup failed.");token=d.token;sessionStorage.setItem("sma_admin_token",token);await load();}catch(x){message("#loginMessage",x.message)}finally{b.disabled=false}});
$("#loginForm").addEventListener("submit",async e=>{e.preventDefault();token=$("#adminToken").value.trim();if(!token)return;$("#loginButton").disabled=true;sessionStorage.setItem("sma_admin_token",token);await load();$("#loginButton").disabled=false});

let financeData=null;
async function loadFinanceReport(){
 const q=new URLSearchParams();const start=$("#financeStart").value,end=$("#financeEnd").value;
 if(start)q.set("start",start);if(end)q.set("end",end);if(!start&&!end)q.set("days",$("#period").value);
 const r=await fetch(API+"/api/admin/finance/report?"+q.toString(),{headers:{Authorization:"Bearer "+token}});
 const d=await r.json();if(!r.ok)throw new Error(d.error||"Finance report could not be loaded.");financeData=d;
 const s=d.summary||{};$("#finRevenue").textContent=fmt(s.gross_revenue);$("#finPaid").textContent=Number(s.paid_transactions||0).toLocaleString("en-KE");$("#finCustomers").textContent=Number(s.paid_customers||0).toLocaleString("en-KE")+" paid customers";$("#finFailed").textContent=Number(s.failed_transactions||0).toLocaleString("en-KE");$("#finUnresolved").textContent=Number(s.unresolved_transactions||0).toLocaleString("en-KE");$("#finMissing").textContent=Number(s.paid_missing_receipt||0).toLocaleString("en-KE");
 const cr=$("#financeCourseRows");cr.replaceChildren();(d.courses||[]).forEach(x=>{const tr=document.createElement("tr");cell(tr,x.course_name);cell(tr,x.paid_transactions);cell(tr,fmt(x.revenue));cr.append(tr)});if(!cr.children.length){const tr=document.createElement("tr");cell(tr,"No revenue for this period").colSpan=3;cr.append(tr)}
 const tb=$("#financeTransactionRows");tb.replaceChildren();(d.transactions||[]).forEach(x=>{const tr=document.createElement("tr");cell(tr,date(x.created_at));cell(tr,x.order_id);cell(tr,x.phone);cell(tr,x.course_name);cell(tr,fmt(x.paid_amount??x.amount));pill(tr,x.status);cell(tr,x.mpesa_receipt||"—");pill(tr,x.reconciliation_status);pill(tr,x.enrolment_status);tb.append(tr)});if(!tb.children.length){const tr=document.createElement("tr");cell(tr,"No transactions in this period").colSpan=9;tb.append(tr)}
 const rr=$("#refundRows");rr.replaceChildren();(d.refundRequests||[]).forEach(x=>{const tr=document.createElement("tr");cell(tr,date(x.created_at));cell(tr,x.order_id);cell(tr,x.phone);cell(tr,fmt(x.amount));cell(tr,x.reason);pill(tr,x.status);const td=document.createElement("td");if(x.status==="requested"&&currentAdmin.role==="super_admin"){for(const decision of ["approved","rejected"]){const b=document.createElement("button");b.type="button";b.className="secondary small";b.textContent=decision;b.addEventListener("click",()=>reviewRefund(x.request_id,decision,b));td.append(b)}}else td.textContent=x.review_note||x.reviewed_by_email||"—";tr.append(td);rr.append(tr)});if(!rr.children.length){const tr=document.createElement("tr");cell(tr,"No refund requests").colSpan=7;rr.append(tr)}
 const ab=$("#financeAuditRows");ab.replaceChildren();(d.audit||[]).forEach(x=>{const tr=document.createElement("tr");cell(tr,date(x.created_at));cell(tr,x.admin_email);cell(tr,x.action);cell(tr,x.target);cell(tr,x.details);ab.append(tr)});if(!ab.children.length){const tr=document.createElement("tr");cell(tr,"No finance audit events yet").colSpan=5;ab.append(tr)}
}
async function reviewRefund(id,decision,button){const note=window.prompt("Enter a review note (5–500 characters):");if(note===null)return;if(note.trim().length<5){window.alert("A review note of at least 5 characters is required.");return}if(!window.confirm("Record this refund request as "+decision+"? This does not transfer money."))return;button.disabled=true;try{const r=await fetch(API+"/api/admin/finance/refund-requests/"+encodeURIComponent(id),{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({decision,reviewNote:note})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Review failed.");message("#dashboardMessage",d.message);await loadFinanceReport()}catch(e){window.alert(e.message);button.disabled=false}}
function exportFinanceCsv(){if(!financeData)return;const cols=["order_id","created_at","phone","course_name","amount","paid_amount","status","mpesa_receipt","paid_phone","result_code","reconciliation_status","enrolment_status"];const rows=financeData.transactions||[];const lines=[cols.join(","),...rows.map(x=>cols.map(k=>'"'+String(x[k]??"").replace(/"/g,'""')+'"').join(","))];const blob=new Blob(["\uFEFF"+lines.join("\r\n")],{type:"text/csv;charset=utf-8"}),u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download="starlink-masters-finance-reconciliation.csv";a.click();URL.revokeObjectURL(u)}
$("#financeRun").addEventListener("click",()=>loadFinanceReport().catch(e=>message("#dashboardMessage",e.message)));
$("#financeCsv").addEventListener("click",exportFinanceCsv);
$("#financePrint").addEventListener("click",()=>window.print());
$("#refundRequestForm").addEventListener("submit",async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{const r=await fetch(API+"/api/admin/finance/refund-requests",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({orderId:$("#refundOrderId").value.trim(),reason:$("#refundReason").value.trim()})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not submit request.");e.target.reset();message("#dashboardMessage",d.message);await loadFinanceReport()}catch(x){window.alert(x.message)}finally{b.disabled=false}});


async function academicRequest(path,method="GET",body){
 const options={method,headers:{Authorization:"Bearer "+token}};
 if(body!==undefined){options.headers["Content-Type"]="application/json";options.body=JSON.stringify(body)}
 const response=await fetch(API+path,options),data=await response.json();
 if(!response.ok)throw new Error(data.error||"Academic management request failed.");
 return data;
}
async function loadAcademicCourses(){
 const data=await academicRequest("/api/admin/academic/courses");
 academicCourses=data.courses||[];
 const rows=$("#managedCourseRows");rows.replaceChildren();
 const select=$("#academicCourseSelect"),selected=select.value;select.replaceChildren();
 const placeholder=document.createElement("option");placeholder.value="";placeholder.textContent="Select course";select.append(placeholder);
 academicCourses.forEach(course=>{
  const option=document.createElement("option");option.value=course.course_id;option.textContent=course.course_name+(course.status==="archived"?" (archived)":"");select.append(option);
  const tr=document.createElement("tr");cell(tr,course.course_name);pill(tr,course.status);pill(tr,Number(course.is_published)===1?"published":"unpublished");cell(tr,course.published_lessons);cell(tr,course.draft_lessons);cell(tr,course.active_enrolments);
  const actions=document.createElement("td"),manage=document.createElement("button");manage.type="button";manage.className="secondary";manage.textContent="Manage lessons";manage.addEventListener("click",()=>{select.value=course.course_id;loadAcademicLessons(course.course_id).catch(e=>message("#dashboardMessage",e.message))});actions.append(manage);
  const toggle=document.createElement("button");toggle.type="button";toggle.className="secondary";toggle.textContent=course.status==="active"?"Archive":"Activate";toggle.addEventListener("click",async()=>{if(!window.confirm((course.status==="active"?"Archive":"Activate")+" course "+course.course_name+"? Existing learner records will be preserved."))return;toggle.disabled=true;try{await academicRequest("/api/admin/academic/courses/"+encodeURIComponent(course.course_id),"PATCH",{status:course.status==="active"?"archived":"active"});await loadAcademicCourses();message("#dashboardMessage","Course status updated.")}catch(e){window.alert(e.message);toggle.disabled=false}});actions.append(toggle);
  const publish=document.createElement("button");publish.type="button";publish.className="secondary";publish.textContent=Number(course.is_published)===1?"Unpublish":"Publish";publish.addEventListener("click",async()=>{if(!window.confirm((Number(course.is_published)===1?"Remove":"Publish")+" "+course.course_name+" "+(Number(course.is_published)===1?"from":"to")+" the public catalogue?"))return;publish.disabled=true;try{await academicRequest("/api/admin/academic/courses/"+encodeURIComponent(course.course_id),"PATCH",{isPublished:Number(course.is_published)!==1});await loadAcademicCourses();message("#dashboardMessage","Course catalogue publication updated.")}catch(e){window.alert(e.message);publish.disabled=false}});actions.append(publish);
  tr.append(actions);rows.append(tr);
 });
 if(!rows.children.length){const tr=document.createElement("tr");cell(tr,"No courses found. Create the first course above.").colSpan=7;rows.append(tr)}
 if(selected&&academicCourses.some(c=>c.course_id===selected))select.value=selected;
 else if(academicCourses.length)select.value=academicCourses[0].course_id;
 if(select.value)await loadAcademicLessons(select.value);
}
async function loadAcademicLessons(courseId){
 const data=await academicRequest("/api/admin/academic/courses/"+encodeURIComponent(courseId)+"/lessons");
 const rows=$("#managedLessonRows");rows.replaceChildren();
 (data.lessons||[]).forEach(lesson=>{
  const tr=document.createElement("tr");cell(tr,lesson.lesson_order);cell(tr,lesson.module_title);cell(tr,lesson.lesson_title);pill(tr,lesson.status);
  const actions=document.createElement("td"),edit=document.createElement("button");edit.type="button";edit.className="secondary";edit.textContent="Edit";edit.addEventListener("click",()=>editAcademicLesson(lesson));actions.append(edit);
  const toggle=document.createElement("button");toggle.type="button";toggle.className="secondary";toggle.textContent=lesson.status==="published"?"Unpublish":lesson.status==="archived"?"Restore draft":"Publish";toggle.addEventListener("click",async()=>{const next=lesson.status==="published"?"draft":"published";if(!window.confirm((next==="published"?"Publish":"Move to draft")+": "+lesson.lesson_title+"?"))return;toggle.disabled=true;try{await academicRequest("/api/admin/academic/lessons/"+encodeURIComponent(lesson.lesson_id),"PATCH",{status:next});await loadAcademicLessons(courseId);await loadAcademicCourses();message("#dashboardMessage","Lesson status updated.")}catch(e){window.alert(e.message);toggle.disabled=false}});actions.append(toggle);tr.append(actions);rows.append(tr);
 });
 if(!rows.children.length){const tr=document.createElement("tr");cell(tr,"No lessons yet. Use the editor below to create the first lesson.").colSpan=5;rows.append(tr)}
}
function resetLessonEditor(){
 $("#lessonForm").reset();$("#editingLessonId").value="";$("#lessonOrder").value="1";$("#lessonStatus").value="draft";$("#lessonEditorTitle").textContent="Create a lesson";$("#saveLessonButton").textContent="Save lesson";$("#lessonPreview").hidden=true;$("#lessonPreview").textContent="";
}
function editAcademicLesson(lesson){
 $("#editingLessonId").value=lesson.lesson_id;$("#lessonModuleTitle").value=lesson.module_title;$("#lessonTitle").value=lesson.lesson_title;$("#lessonOrder").value=lesson.lesson_order;$("#lessonStatus").value=lesson.status==="archived"?"draft":lesson.status;$("#lessonContent").value=lesson.content_markdown;$("#lessonEditorTitle").textContent="Edit lesson: "+lesson.lesson_title;$("#saveLessonButton").textContent="Save changes";$("#lessonPreview").hidden=true;$("#lessonForm").scrollIntoView({behavior:"smooth",block:"start"});
}


$("#academicCourseSelect").addEventListener("change",()=>{resetLessonEditor();if($("#academicCourseSelect").value)loadAcademicLessons($("#academicCourseSelect").value).catch(e=>message("#dashboardMessage",e.message))});
$("#createCourseForm").addEventListener("submit",async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{const data=await academicRequest("/api/admin/academic/courses","POST",{courseName:$("#newCourseName").value,description:$("#newCourseDescription").value});e.target.reset();await loadAcademicCourses();if(data.course)$("#academicCourseSelect").value=data.course.course_id;await loadAcademicLessons($("#academicCourseSelect").value);message("#dashboardMessage",data.message)}catch(x){window.alert(x.message)}finally{b.disabled=false}});
$("#lessonForm").addEventListener("submit",async e=>{e.preventDefault();const courseId=$("#academicCourseSelect").value;if(!courseId){window.alert("Select a course first.");return}const b=$("#saveLessonButton");b.disabled=true;const payload={moduleTitle:$("#lessonModuleTitle").value,lessonTitle:$("#lessonTitle").value,lessonOrder:Number($("#lessonOrder").value),status:$("#lessonStatus").value,contentMarkdown:$("#lessonContent").value};try{const id=$("#editingLessonId").value;if(id){await academicRequest("/api/admin/academic/lessons/"+encodeURIComponent(id),"PATCH",payload)}else{await academicRequest("/api/admin/academic/lessons","POST",{...payload,courseId})}resetLessonEditor();await loadAcademicLessons(courseId);await loadAcademicCourses();message("#dashboardMessage","Lesson saved successfully.")}catch(x){window.alert(x.message)}finally{b.disabled=false}});
$("#previewLessonButton").addEventListener("click",()=>{const preview=$("#lessonPreview");preview.textContent=$("#lessonContent").value;preview.hidden=!preview.hidden});
$("#resetLessonButton").addEventListener("click",resetLessonEditor);

$("#refreshButton").addEventListener("click",load);$("#period").addEventListener("change",load);$("#studentSearch").addEventListener("input",renderStudents);$("#exportButton").addEventListener("click",exportCsv);
async function loadAdmins(){const r=await fetch(API+"/api/admin/users",{headers:{Authorization:"Bearer "+token}});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load administrators.");const body=$("#adminRows");body.replaceChildren();(d.admins||[]).forEach(a=>{const tr=document.createElement("tr");cell(tr,a.full_name);cell(tr,a.email);cell(tr,a.role.replace("_"," "));pill(tr,a.status);const td=document.createElement("td");if(a.email!=="starlinkmasters@gmail.com"){const role=document.createElement("select");["finance_admin","academic_admin","support_admin","super_admin"].forEach(v=>{const o=document.createElement("option");o.value=v;o.textContent=v.replace("_"," ");role.append(o)});role.value=a.role;role.addEventListener("change",()=>adminPatch(a.admin_id,{role:role.value}));td.append(role);const status=document.createElement("select");["active","suspended","revoked"].forEach(v=>{const o=document.createElement("option");o.value=v;o.textContent=v;status.append(o)});status.value=a.status;status.addEventListener("change",()=>adminPatch(a.admin_id,{status:status.value}));td.append(status)}else td.textContent="Primary owner";tr.append(td);body.append(tr)})}
async function adminPatch(id,payload){const r=await fetch(API+"/api/admin/users/"+id,{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(payload)});const d=await r.json();if(!r.ok){window.alert(d.error||"Update failed.");return}await loadAdmins()}
$("#createAdminForm").addEventListener("submit",async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{checkPassword($("#newAdminPassword").value,$("#newAdminPasswordConfirm").value);const r=await fetch(API+"/api/admin/users",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({name:$("#newAdminName").value,email:$("#newAdminEmail").value,role:$("#newAdminRole").value,password:$("#newAdminPassword").value})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not create administrator.");e.target.reset();await loadAdmins();message("#dashboardMessage","Administrator account created.")}catch(x){window.alert(x.message)}finally{b.disabled=false}});
$("#changePasswordForm").addEventListener("submit",async e=>{e.preventDefault();try{checkPassword($("#nextPassword").value,$("#nextPasswordConfirm").value)}catch(x){window.alert(x.message);return}const r=await fetch(API+"/api/admin/auth/change-password",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({currentPassword:$("#currentPassword").value,newPassword:$("#nextPassword").value})});const d=await r.json();if(!r.ok){window.alert(d.error||"Password change failed.");return}token=d.token;sessionStorage.setItem("sma_admin_token",token);e.target.reset();window.alert(d.message)});
$("#logoutButton").addEventListener("click",async()=>{try{await fetch(API+"/api/admin/auth/logout",{method:"POST",headers:{Authorization:"Bearer "+token}})}catch{}sessionStorage.removeItem("sma_admin_token");token="";records=[];$("#dashboard").classList.add("hidden");$("#loginPanel").classList.remove("hidden");$("#adminToken").value=""});

const resetToken=new URLSearchParams(window.location.search).get("reset");
if(resetToken){$("#accountLoginForm").hidden=true;$("#resetPanel").hidden=false;}
$("#requestResetForm").addEventListener("submit",async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{const r=await fetch(API+"/api/admin/auth/request-reset",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:$("#resetEmail").value})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not request password reset.");message("#loginMessage",d.message)}catch(x){message("#loginMessage",x.message)}finally{b.disabled=false}});
$("#resetPasswordForm").addEventListener("submit",async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{checkPassword($("#resetNewPassword").value,$("#resetNewPasswordConfirm").value);const r=await fetch(API+"/api/admin/auth/reset-password",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token:resetToken,password:$("#resetNewPassword").value})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Password reset failed.");message("#loginMessage",d.message);$("#resetPanel").hidden=true;$("#accountLoginForm").hidden=false;history.replaceState(null,"",window.location.pathname)}catch(x){message("#loginMessage",x.message)}finally{b.disabled=false}});

if(token){$("#adminToken").value=token;load()}
