const SUPABASE_URL="https://eeepyscpunpunqzjlgni.supabase.co";
const SUPABASE_KEY="sb_publishable_2KeQnB0wOyLI2iDenTsu2g_m7_GDpQO";
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
const $=id=>document.getElementById(id);
const fmt=new Intl.NumberFormat("hu-HU",{style:"currency",currency:"HUF",maximumFractionDigits:0});
let workers=[],projects=[];
const todayIso=()=>new Date().toISOString().slice(0,10);
function showMessage(el,text,ok=false){el.textContent=text;el.classList.toggle("ok",ok)}
function escapeHtml(v){return String(v??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#039;")}
async function boot(){ $("workDate").value=todayIso(); $("costDate").value=todayIso(); if($("exportMonth"))$("exportMonth").value=todayIso().slice(0,7);if($("calendarMonth"))$("calendarMonth").value=todayIso().slice(0,7); const{data:{session}}=await db.auth.getSession(); session?await enterApp(session.user):showLogin(); db.auth.onAuthStateChange(async(_e,s)=>s?await enterApp(s.user):showLogin()); }
function showLogin(){ $("loginView").classList.remove("hidden"); $("appView").classList.add("hidden"); $("logoutBtn").classList.add("hidden"); $("userLabel").textContent="Nincs bejelentkezve"; }
async function enterApp(user){ $("loginView").classList.add("hidden"); $("appView").classList.remove("hidden"); $("logoutBtn").classList.remove("hidden"); $("userLabel").textContent=user.email||"Bejelentkezve"; await Promise.all([loadWorkers(),loadProjects()]); await Promise.all([loadDashboard(),loadEntries(),loadCalendar()]); }
$("loginBtn").onclick=async()=>{const email=$("emailInput").value.trim(),password=$("passwordInput").value;if(!email||!password)return showMessage($("loginMessage"),"Add meg az e-mail-címet és a jelszót.");const{error}=await db.auth.signInWithPassword({email,password});if(error)showMessage($("loginMessage"),"Sikertelen belépés: "+error.message)};
$("passwordInput").addEventListener("keydown",e=>{if(e.key==="Enter")$("loginBtn").click()});
$("logoutBtn").onclick=()=>db.auth.signOut();
document.querySelectorAll(".tab").forEach(b=>b.onclick=async()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));document.querySelectorAll(".panel").forEach(x=>x.classList.remove("active-panel"));b.classList.add("active");$(b.dataset.target).classList.add("active-panel");if(b.dataset.target==="entriesSection")await loadEntries();if(b.dataset.target==="calendarSection")await loadCalendar()});
async function loadWorkers(){const{data,error}=await db.from("dolgozok").select("*").eq("aktiv",true).order("id");if(error)throw error;workers=data||[];renderWorkerRows()}
function renderWorkerRows(){const c=$("workerRows");c.innerHTML="";workers.forEach(w=>{const row=$("workerTemplate").content.firstElementChild.cloneNode(true);row.dataset.workerId=w.id;row.dataset.dailyRate=w.napi_dij;row.querySelector(".worker-name").textContent=w.nev;const s=row.querySelector(".worker-type"),custom=row.querySelector(".worker-custom"),price=row.querySelector(".worker-price");const update=()=>{custom.classList.toggle("hidden",s.value!=="Egyedi díj");let a=0;if(s.value==="Teljes nap")a=+w.napi_dij;if(s.value==="Fél nap")a=+w.napi_dij/2;if(s.value==="Egyedi díj")a=+(custom.value||0);price.textContent=a?fmt.format(a):""};s.onchange=update;custom.oninput=update;update();c.appendChild(row)})}
async function loadProjects(){const{data,error}=await db.from("projektek").select("*").order("letrehozva",{ascending:false});if(error)throw error;projects=data||[];renderProjectSelects();renderProjects()}
function renderProjectSelects(){
const active=projects.filter(p=>p.statusz!=="Befejezett");
[$("workProject"),$("costProject")].forEach(s=>{const cur=s.value;s.innerHTML='<option value="">Válassz projektet</option>';active.forEach(p=>s.insertAdjacentHTML("beforeend",`<option value="${p.id}">${escapeHtml(p.projekt_neve)}</option>`));s.value=cur});
const f=$("entryProjectFilter"),cur=f.value;f.innerHTML='<option value="">Minden projekt</option>';projects.forEach(p=>f.insertAdjacentHTML("beforeend",`<option value="${p.id}">${escapeHtml(p.projekt_neve)}</option>`));f.value=cur;
const ep=$("exportProject");if(ep){const old=ep.value;ep.innerHTML='<option value="">Válassz projektet</option>';projects.forEach(p=>ep.insertAdjacentHTML("beforeend",`<option value="${p.id}">${escapeHtml(p.projekt_neve)}</option>`));ep.value=old;}
const ew=$("exportWorker");if(ew){const oldW=ew.value;ew.innerHTML='<option value="">Minden dolgozó</option>';workers.forEach(w=>ew.insertAdjacentHTML("beforeend",`<option value="${w.id}">${escapeHtml(w.nev)}</option>`));ew.value=oldW;}
}
function renderProjects(){const c=$("projectList");c.innerHTML=projects.length?"":'<div class="empty">Még nincs projekt.</div>';projects.forEach(p=>{const d=document.createElement("div");d.className="card";d.innerHTML=`<h3><span class="project-color-badge" style="background:${escapeHtml(p.szin||"#0b3d91")}"></span>${escapeHtml(p.projekt_neve)} ${p.rovid_kod?`(${escapeHtml(p.rovid_kod)})`:""}</h3><div class="meta">${escapeHtml([p.megrendelo,p.helyszin].filter(Boolean).join(" • "))}</div><div class="kpi"><span>Státusz</span><b>${escapeHtml(p.statusz)}</b></div><div class="kpi"><span>Vállalt bevétel</span><b>${fmt.format(+p.vallalt_bevetel||0)}</b></div><div class="kpi"><span>Befolyt bevétel</span><b>${fmt.format(+p.befolyt_bevetel||0)}</b></div><div class="actions" style="margin-top:12px"><button class="secondary edit">Szerkesztés</button><button class="danger del">Törlés</button></div>`;d.querySelector(".edit").onclick=()=>editProject(p);d.querySelector(".del").onclick=()=>deleteProject(p);c.appendChild(d)})}
$("projectForm").onsubmit=async e=>{e.preventDefault();const id=$("projectId").value,p={projekt_neve:$("projectName").value.trim(),megrendelo:$("customerName").value.trim()||null,helyszin:$("location").value.trim()||null,kezdes_datum:$("startDate").value||null,befejezes_datum:$("endDate").value||null,vallalt_bevetel:+$("contractRevenue").value||0,befolyt_bevetel:+$("receivedRevenue").value||0,statusz:$("projectStatus").value,rovid_kod:($("projectCode").value.trim().toUpperCase()||null),szin:$("projectColor").value,megjegyzes:$("projectNote").value.trim()||null};const r=id?await db.from("projektek").update(p).eq("id",id):await db.from("projektek").insert(p);if(r.error)return alert("Mentési hiba: "+r.error.message);resetProjectForm();await loadProjects();await Promise.all([loadDashboard(),loadEntries()])};
function editProject(p){$("projectId").value=p.id;$("projectName").value=p.projekt_neve||"";$("customerName").value=p.megrendelo||"";$("location").value=p.helyszin||"";$("startDate").value=p.kezdes_datum||"";$("endDate").value=p.befejezes_datum||"";$("contractRevenue").value=p.vallalt_bevetel||0;$("receivedRevenue").value=p.befolyt_bevetel||0;$("projectStatus").value=p.statusz||"Aktív";$("projectCode").value=p.rovid_kod||"";$("projectColor").value=p.szin||"#0b3d91";$("projectNote").value=p.megjegyzes||"";$("projectCancelBtn").classList.remove("hidden");scrollTo({top:0,behavior:"smooth"})}
function resetProjectForm(){$("projectForm").reset();$("projectId").value="";$("projectStatus").value="Aktív";$("projectCode").value="";$("projectColor").value="#0b3d91";$("projectCancelBtn").classList.add("hidden")}
$("projectCancelBtn").onclick=resetProjectForm;
async function deleteProject(p){if(!confirm(`Biztosan törlöd?\n\n${p.projekt_neve}\n\nMinden kapcsolódó adat törlődik.`))return;const{error}=await db.from("projektek").delete().eq("id",p.id);if(error)return alert(error.message);await loadProjects();await Promise.all([loadDashboard(),loadEntries()])}
$("workForm").onsubmit=async e=>{e.preventDefault();showMessage($("workMessage"),"");const pid=+$("workProject").value,date=$("workDate").value,note=$("workNote").value.trim()||null;if(!pid||!date)return showMessage($("workMessage"),"Válassz dátumot és projektet.");const rows=[];for(const row of document.querySelectorAll(".worker-row")){const type=row.querySelector(".worker-type").value;if(type==="Nem dolgozott")continue;const rate=+row.dataset.dailyRate,custom=+row.querySelector(".worker-custom").value||0;let amount=rate,customValue=null;if(type==="Fél nap")amount=rate/2;if(type==="Egyedi díj"){if(custom<=0)return showMessage($("workMessage"),"Az egyedi díjnál adj meg összeget.");amount=custom;customValue=custom}rows.push({datum:date,projekt_id:pid,dolgozo_id:+row.dataset.workerId,dijazas_tipusa:type,egyedi_dij:customValue,elszamolt_dij:amount,megjegyzes:note})}if(!rows.length)return showMessage($("workMessage"),"Legalább egy dolgozót jelölj meg.");const{error}=await db.from("munkak").insert(rows);if(error)return showMessage($("workMessage"),"Mentési hiba: "+error.message);document.querySelectorAll(".worker-type").forEach(s=>{s.value="Nem dolgozott";s.dispatchEvent(new Event("change"))});$("workNote").value="";showMessage($("workMessage"),"A napi munka mentve.",true);await Promise.all([loadDashboard(),loadEntries()])};
$("costForm").onsubmit=async e=>{e.preventDefault();showMessage($("costMessage"),"");const p={datum:$("costDate").value,projekt_id:+$("costProject").value,koltseg_tipusa:$("costType").value,osszeg:+$("costAmount").value,megjegyzes:$("costNote").value.trim()||null};if(!p.datum||!p.projekt_id||p.osszeg<=0)return showMessage($("costMessage"),"Töltsd ki a kötelező mezőket.");const{error}=await db.from("koltsegek").insert(p);if(error)return showMessage($("costMessage"),"Mentési hiba: "+error.message);$("costAmount").value="";$("costNote").value="";showMessage($("costMessage"),"A költség mentve.",true);await Promise.all([loadDashboard(),loadEntries()])};
async function loadDashboard(){const{data,error}=await db.from("projekt_osszesito").select("*").order("projekt_neve"),c=$("dashboardCards");c.innerHTML="";if(error)return c.innerHTML=`<div class="card">${escapeHtml(error.message)}</div>`;if(!data?.length)return c.innerHTML='<div class="empty">Még nincs megjeleníthető projekt.</div>';data.forEach(p=>{const r=+p.eredmeny||0,d=document.createElement("article");d.className="card "+(r>0?"result-positive":r<0?"result-negative":"result-neutral");d.innerHTML=`<h3><span class="project-color-badge" style="background:${escapeHtml(p.szin||"#0b3d91")}"></span>${escapeHtml(p.projekt_neve)} ${p.rovid_kod?`(${escapeHtml(p.rovid_kod)})`:""}</h3><div class="kpi"><span>Résztvevők</span><b>${p.resztvevok_szama||0} fő</b></div><div class="kpi"><span>Munkaköltség</span><b>${fmt.format(+p.munkakoltseg||0)}</b></div><div class="kpi"><span>Egyéb költség</span><b>${fmt.format(+p.osszes_egyeb_koltseg||0)}</b></div><div class="kpi"><span>Összes költség</span><b>${fmt.format(+p.osszes_koltseg||0)}</b></div><div class="kpi"><span>Befolyt bevétel</span><b>${fmt.format(+p.befolyt_bevetel||0)}</b></div><div class="kpi"><span>Eredmény</span><b>${fmt.format(r)}</b></div><div class="kpi"><span>Nyereséghányad</span><b>${(+p.nyereseg_szazalek||0).toFixed(1)}%</b></div>`;c.appendChild(d)})}
$("refreshDashboardBtn").onclick=loadDashboard;
async function loadEntries(){const pid=$("entryProjectFilter").value,from=$("entryFrom").value,to=$("entryTo").value,type=$("entryTypeFilter").value;const projectMap=Object.fromEntries(projects.map(p=>[p.id,p.projekt_neve])),workerMap=Object.fromEntries(workers.map(w=>[w.id,w.nev]));
if(type!=="cost"){let q=db.from("munkak").select("*").order("datum",{ascending:false}).order("id",{ascending:false});if(pid)q=q.eq("projekt_id",+pid);if(from)q=q.gte("datum",from);if(to)q=q.lte("datum",to);const{data,error}=await q;const c=$("workEntries");c.innerHTML="";if(error)c.innerHTML=`<div class="empty">${escapeHtml(error.message)}</div>`;else if(!data?.length)c.innerHTML='<div class="empty">Nincs munka-bejegyzés.</div>';else data.forEach(x=>{const d=document.createElement("div");d.className="card entry-card";d.innerHTML=`<div class="entry-top"><div><div class="entry-title">${escapeHtml(x.datum)} • ${escapeHtml(workerMap[x.dolgozo_id]||"Ismeretlen")}</div><div class="entry-sub">${escapeHtml(projectMap[x.projekt_id]||"Ismeretlen projekt")} • ${escapeHtml(x.dijazas_tipusa)} • ${fmt.format(+x.elszamolt_dij||0)}</div>${x.megjegyzes?`<div class="entry-sub">${escapeHtml(x.megjegyzes)}</div>`:""}</div><div class="entry-actions"><button class="danger">Törlés</button></div></div>`;d.querySelector("button").onclick=()=>deleteWorkEntry(x);c.appendChild(d)})}else $("workEntries").innerHTML='<div class="empty">A szűrés szerint elrejtve.</div>';
if(type!=="work"){let q=db.from("koltsegek").select("*").order("datum",{ascending:false}).order("id",{ascending:false});if(pid)q=q.eq("projekt_id",+pid);if(from)q=q.gte("datum",from);if(to)q=q.lte("datum",to);const{data,error}=await q;const c=$("costEntries");c.innerHTML="";if(error)c.innerHTML=`<div class="empty">${escapeHtml(error.message)}</div>`;else if(!data?.length)c.innerHTML='<div class="empty">Nincs költség-bejegyzés.</div>';else data.forEach(x=>{const d=document.createElement("div");d.className="card entry-card entry-cost";d.innerHTML=`<div class="entry-top"><div><div class="entry-title">${escapeHtml(x.datum)} • ${escapeHtml(x.koltseg_tipusa)}</div><div class="entry-sub">${escapeHtml(projectMap[x.projekt_id]||"Ismeretlen projekt")} • ${fmt.format(+x.osszeg||0)}</div>${x.megjegyzes?`<div class="entry-sub">${escapeHtml(x.megjegyzes)}</div>`:""}</div><div class="entry-actions"><button class="danger">Törlés</button></div></div>`;d.querySelector("button").onclick=()=>deleteCostEntry(x);c.appendChild(d)})}else $("costEntries").innerHTML='<div class="empty">A szűrés szerint elrejtve.</div>'}
async function deleteWorkEntry(x){if(!confirm(`Biztosan törlöd ezt a munka-bejegyzést?\n\n${x.datum} • ${fmt.format(+x.elszamolt_dij||0)}`))return;const{error}=await db.from("munkak").delete().eq("id",x.id);if(error)return alert(error.message);await Promise.all([loadEntries(),loadDashboard()])}
async function deleteCostEntry(x){if(!confirm(`Biztosan törlöd ezt a költséget?\n\n${x.datum} • ${fmt.format(+x.osszeg||0)}`))return;const{error}=await db.from("koltsegek").delete().eq("id",x.id);if(error)return alert(error.message);await Promise.all([loadEntries(),loadDashboard()])}
["entryProjectFilter","entryFrom","entryTo","entryTypeFilter"].forEach(id=>$(id).onchange=loadEntries);
$("refreshEntriesBtn").onclick=loadEntries;

function safeFileName(value){
  return String(value||"export")
    .normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .replace(/[^a-zA-Z0-9_-]+/g,"_")
    .replace(/^_+|_+$/g,"");
}
function excelDate(value){
  return value||"";
}
function addSheet(workbook,name,rows,widths=[]){
  const sheet=XLSX.utils.aoa_to_sheet(rows);
  if(widths.length)sheet["!cols"]=widths.map(w=>({wch:w}));
  XLSX.utils.book_append_sheet(workbook,sheet,name.slice(0,31));
}
async function fetchProjectExport(projectId){
  const project=projects.find(p=>+p.id===+projectId);
  if(!project)throw new Error("Válassz projektet.");
  const [{data:work,error:workError},{data:costs,error:costError},{data:summary,error:summaryError}]=await Promise.all([
    db.from("munkak").select("*").eq("projekt_id",+projectId).order("datum").order("id"),
    db.from("koltsegek").select("*").eq("projekt_id",+projectId).order("datum").order("id"),
    db.from("projekt_osszesito").select("*").eq("projekt_id",+projectId).maybeSingle()
  ]);
  if(workError)throw workError;if(costError)throw costError;if(summaryError)throw summaryError;
  return{project,work:work||[],costs:costs||[],summary:summary||{}};
}
function buildWorkerSummary(workRows){
  const map=new Map();
  for(const row of workRows){
    const worker=workers.find(w=>+w.id===+row.dolgozo_id);
    const name=worker?.nev||"Ismeretlen";
    if(!map.has(name))map.set(name,{nev:name,teljes:0,fel:0,egyedi:0,bejegyzes:0,osszeg:0});
    const item=map.get(name);item.bejegyzes++;item.osszeg+=Number(row.elszamolt_dij||0);
    if(row.dijazas_tipusa==="Teljes nap")item.teljes++;
    if(row.dijazas_tipusa==="Fél nap")item.fel++;
    if(row.dijazas_tipusa==="Egyedi díj")item.egyedi++;
  }
  return[...map.values()].sort((a,b)=>a.nev.localeCompare(b.nev,"hu"));
}
async function exportProjectExcel(){
  const message=$("projectExportMessage");showMessage(message,"");
  try{
    const projectId=$("exportProject").value;
    const{project,work,costs,summary}=await fetchProjectExport(projectId);
    const workbook=XLSX.utils.book_new();
    const summaryRows=[
      ["PROJEKTELSZÁMOLÁS"],
      [],
      ["Projekt",project.projekt_neve],
      ["Megrendelő",project.megrendelo||""],
      ["Helyszín",project.helyszin||""],
      ["Kezdés",excelDate(project.kezdes_datum)],
      ["Befejezés",excelDate(project.befejezes_datum)],
      ["Státusz",project.statusz||""],
      [],
      ["Vállalt bevétel",Number(project.vallalt_bevetel||0)],
      ["Befolyt bevétel",Number(project.befolyt_bevetel||0)],
      ["Munkaköltség",Number(summary.munkakoltseg||0)],
      ["Anyagköltség",Number(summary.anyagkoltseg||0)],
      ["Üzemanyagköltség",Number(summary.uzemanyagkoltseg||0)],
      ["Egyéb költség",Number(summary.egyeb_koltseg||0)],
      ["Összes költség",Number(summary.osszes_koltseg||0)],
      ["Eredmény",Number(summary.eredmeny||0)],
      ["Nyereséghányad",Number(summary.nyereseg_szazalek||0)/100]
    ];
    addSheet(workbook,"Projekt összesítő",summaryRows,[24,24]);
    const workRows=[["Dátum","Dolgozó","Díjazás","Egyedi díj","Elszámolt díj","Megjegyzés"]];
    work.forEach(r=>{const w=workers.find(x=>+x.id===+r.dolgozo_id);workRows.push([r.datum,w?.nev||"Ismeretlen",r.dijazas_tipusa,Number(r.egyedi_dij||0),Number(r.elszamolt_dij||0),r.megjegyzes||""])});
    addSheet(workbook,"Munkaidő",workRows,[12,18,16,14,16,35]);
    const costRows=[["Dátum","Költségtípus","Összeg","Megjegyzés"]];
    costs.forEach(r=>costRows.push([r.datum,r.koltseg_tipusa,Number(r.osszeg||0),r.megjegyzes||""]));
    addSheet(workbook,"Költségek",costRows,[12,24,16,40]);
    const workerRows=[["Dolgozó","Teljes nap","Fél nap","Egyedi díj","Bejegyzések","Összes munkadíj"]];
    buildWorkerSummary(work).forEach(r=>workerRows.push([r.nev,r.teljes,r.fel,r.egyedi,r.bejegyzes,r.osszeg]));
    addSheet(workbook,"Dolgozói bontás",workerRows,[20,12,12,12,14,18]);
    XLSX.writeFile(workbook,`${safeFileName(project.projekt_neve)}_projektelszamolas.xlsx`);
    showMessage(message,"Az Excel elkészült.",true);
  }catch(error){showMessage(message,"Exportálási hiba: "+error.message)}
}
function printableDocument(title,subtitle,summaryRows,tables){
  const rowsHtml=summaryRows.map(([a,b])=>`<tr><th>${escapeHtml(a)}</th><td>${escapeHtml(b)}</td></tr>`).join("");
  const tablesHtml=tables.map(t=>`<h2>${escapeHtml(t.title)}</h2><table><thead><tr>${t.headers.map(h=>`<th>${escapeHtml(h)}</th>`).join("")}</tr></thead><tbody>${t.rows.map(row=>`<tr>${row.map(cell=>`<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table>`).join("");
  return`<!doctype html><html lang="hu"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
  body{font-family:Arial,sans-serif;color:#172033;margin:28px}h1{margin-bottom:4px}h2{margin-top:26px;border-bottom:2px solid #172033;padding-bottom:5px}.sub{color:#555;margin-bottom:20px}
  table{width:100%;border-collapse:collapse;margin:10px 0 18px;font-size:12px}th,td{border:1px solid #999;padding:7px;text-align:left;vertical-align:top}th{background:#eee}
  .summary{max-width:700px}.summary th{width:45%}@page{size:A4;margin:14mm}@media print{button{display:none}}
  </style></head><body><button onclick="window.print()">Nyomtatás / Mentés PDF-ként</button><h1>${escapeHtml(title)}</h1><div class="sub">${escapeHtml(subtitle)}</div><table class="summary">${rowsHtml}</table>${tablesHtml}<script>setTimeout(()=>window.print(),500)<\/script></body></html>`;
}
async function exportProjectPdf(){
  const message=$("projectExportMessage");showMessage(message,"");
  const win=window.open("","_blank");
  if(!win){showMessage(message,"A böngésző letiltotta a felugró ablakot.");return}
  win.document.write("<p>Jelentés készítése…</p>");
  try{
    const{project,work,costs,summary}=await fetchProjectExport($("exportProject").value);
    const workerMap=Object.fromEntries(workers.map(w=>[w.id,w.nev]));
    const summaryRows=[
      ["Projekt",project.projekt_neve],["Megrendelő",project.megrendelo||""],["Helyszín",project.helyszin||""],
      ["Időszak",[project.kezdes_datum,project.befejezes_datum].filter(Boolean).join(" – ")],["Státusz",project.statusz||""],
      ["Vállalt bevétel",fmt.format(+project.vallalt_bevetel||0)],["Befolyt bevétel",fmt.format(+project.befolyt_bevetel||0)],
      ["Munkaköltség",fmt.format(+summary.munkakoltseg||0)],["Egyéb költség",fmt.format(+summary.osszes_egyeb_koltseg||0)],
      ["Összes költség",fmt.format(+summary.osszes_koltseg||0)],["Eredmény",fmt.format(+summary.eredmeny||0)],
      ["Nyereséghányad",`${(+summary.nyereseg_szazalek||0).toFixed(1)}%`]
    ];
    const tables=[
      {title:"Munkaidő",headers:["Dátum","Dolgozó","Díjazás","Elszámolt díj","Megjegyzés"],rows:work.map(r=>[r.datum,workerMap[r.dolgozo_id]||"Ismeretlen",r.dijazas_tipusa,fmt.format(+r.elszamolt_dij||0),r.megjegyzes||""])},
      {title:"Költségek",headers:["Dátum","Típus","Összeg","Megjegyzés"],rows:costs.map(r=>[r.datum,r.koltseg_tipusa,fmt.format(+r.osszeg||0),r.megjegyzes||""])}
    ];
    win.document.open();win.document.write(printableDocument("Projektelszámolás",project.projekt_neve,summaryRows,tables));win.document.close();
    showMessage(message,"A PDF-nyomtatási nézet megnyílt.",true);
  }catch(error){win.close();showMessage(message,"Exportálási hiba: "+error.message)}
}
async function fetchMonthlyExport(){
  const month=$("exportMonth").value;
  if(!month)throw new Error("Válassz hónapot.");
  const workerId=$("exportWorker").value;
  const from=`${month}-01`;
  const endDate=new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0);
  const to=`${month}-${String(endDate.getDate()).padStart(2,"0")}`;
  let q=db.from("munkak").select("*").gte("datum",from).lte("datum",to).order("datum").order("id");
  if(workerId)q=q.eq("dolgozo_id",+workerId);
  const{data,error}=await q;if(error)throw error;
  return{month,workerId,rows:data||[]};
}
function monthlySummaries(rows){
  const map=new Map();
  rows.forEach(r=>{
    const w=workers.find(x=>+x.id===+r.dolgozo_id);const name=w?.nev||"Ismeretlen";
    if(!map.has(name))map.set(name,{nev:name,teljes:0,fel:0,egyedi:0,bejegyzes:0,osszeg:0});
    const s=map.get(name);s.bejegyzes++;s.osszeg+=+r.elszamolt_dij||0;
    if(r.dijazas_tipusa==="Teljes nap")s.teljes++;
    if(r.dijazas_tipusa==="Fél nap")s.fel++;
    if(r.dijazas_tipusa==="Egyedi díj")s.egyedi++;
  });
  return[...map.values()].sort((a,b)=>a.nev.localeCompare(b.nev,"hu"));
}
async function exportWorkerExcel(){
  const message=$("workerExportMessage");showMessage(message,"");
  try{
    const{month,workerId,rows}=await fetchMonthlyExport();
    const workbook=XLSX.utils.book_new();
    const projectMap=Object.fromEntries(projects.map(p=>[p.id,p.projekt_neve]));
    const workerMap=Object.fromEntries(workers.map(w=>[w.id,w.nev]));
    const detail=[["Dátum","Dolgozó","Projekt","Díjazás","Elszámolt díj","Megjegyzés"]];
    rows.forEach(r=>detail.push([r.datum,workerMap[r.dolgozo_id]||"Ismeretlen",projectMap[r.projekt_id]||"Ismeretlen projekt",r.dijazas_tipusa,+r.elszamolt_dij||0,r.megjegyzes||""]));
    addSheet(workbook,"Havi részletek",detail,[12,18,28,16,18,35]);
    const summary=[["Dolgozó","Teljes nap","Fél nap","Egyedi díj","Bejegyzések","Havi munkadíj"]];
    monthlySummaries(rows).forEach(r=>summary.push([r.nev,r.teljes,r.fel,r.egyedi,r.bejegyzes,r.osszeg]));
    addSheet(workbook,"Havi összesítő",summary,[20,12,12,12,14,18]);
    const selected=workerId?workers.find(w=>+w.id===+workerId)?.nev:"Minden_dolgozo";
    XLSX.writeFile(workbook,`${safeFileName(selected)}_${month}_havi_elszamolas.xlsx`);
    showMessage(message,"Az Excel elkészült.",true);
  }catch(error){showMessage(message,"Exportálási hiba: "+error.message)}
}
async function exportWorkerPdf(){
  const message=$("workerExportMessage");showMessage(message,"");
  const win=window.open("","_blank");
  if(!win){showMessage(message,"A böngésző letiltotta a felugró ablakot.");return}
  win.document.write("<p>Jelentés készítése…</p>");
  try{
    const{month,workerId,rows}=await fetchMonthlyExport();
    const projectMap=Object.fromEntries(projects.map(p=>[p.id,p.projekt_neve]));
    const workerMap=Object.fromEntries(workers.map(w=>[w.id,w.nev]));
    const selected=workerId?workerMap[workerId]:"Minden dolgozó";
    const summaries=monthlySummaries(rows);
    const total=summaries.reduce((a,b)=>a+b.osszeg,0);
    const summaryRows=[["Hónap",month],["Dolgozó",selected],["Bejegyzések",String(rows.length)],["Összes munkadíj",fmt.format(total)]];
    const tables=[
      {title:"Havi összesítő",headers:["Dolgozó","Teljes nap","Fél nap","Egyedi díj","Bejegyzések","Munkadíj"],rows:summaries.map(r=>[r.nev,r.teljes,r.fel,r.egyedi,r.bejegyzes,fmt.format(r.osszeg)])},
      {title:"Részletes munkaidő",headers:["Dátum","Dolgozó","Projekt","Díjazás","Elszámolt díj","Megjegyzés"],rows:rows.map(r=>[r.datum,workerMap[r.dolgozo_id]||"Ismeretlen",projectMap[r.projekt_id]||"Ismeretlen projekt",r.dijazas_tipusa,fmt.format(+r.elszamolt_dij||0),r.megjegyzes||""])}
    ];
    win.document.open();win.document.write(printableDocument("Dolgozói havi elszámolás",`${selected} • ${month}`,summaryRows,tables));win.document.close();
    showMessage(message,"A PDF-nyomtatási nézet megnyílt.",true);
  }catch(error){win.close();showMessage(message,"Exportálási hiba: "+error.message)}
}
$("projectExcelBtn").onclick=exportProjectExcel;
$("projectPdfBtn").onclick=exportProjectPdf;
$("workerExcelBtn").onclick=exportWorkerExcel;
$("workerPdfBtn").onclick=exportWorkerPdf;


function shiftMonth(value,delta){const[y,m]=value.split("-").map(Number),d=new Date(y,m-1+delta,1);return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`}
function isLightColor(hex){const c=String(hex||"#0b3d91").replace("#","");if(c.length!==6)return false;const r=parseInt(c.slice(0,2),16),g=parseInt(c.slice(2,4),16),b=parseInt(c.slice(4,6),16);return(.299*r+.587*g+.114*b)>170}
function monthBounds(month){const[year,mon]=month.split("-").map(Number),first=new Date(year,mon-1,1),last=new Date(year,mon,0),mondayIndex=(first.getDay()+6)%7,start=new Date(first),end=new Date(last);start.setDate(first.getDate()-mondayIndex);end.setDate(last.getDate()+(6-((last.getDay()+6)%7)));const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;return{year,mon,start,end,from:iso(start),to:iso(end),iso}}
async function loadCalendar(){if(!$("calendarGrid"))return;if(!projects.length){$("calendarGrid").innerHTML='<div class="empty">Még nincs projekt.</div>';return}const month=$("calendarMonth").value||todayIso().slice(0,7),b=monthBounds(month),{data,error}=await db.from("munkak").select("*").gte("datum",b.from).lte("datum",b.to).order("datum"),grid=$("calendarGrid");grid.innerHTML="";if(error){grid.innerHTML=`<div class="empty">${escapeHtml(error.message)}</div>`;return}const rows=data||[],projectMap=Object.fromEntries(projects.map(p=>[p.id,p])),byDate=new Map();rows.forEach(r=>{if(!byDate.has(r.datum))byDate.set(r.datum,new Map());const pmap=byDate.get(r.datum);if(!pmap.has(r.projekt_id))pmap.set(r.projekt_id,[]);pmap.get(r.projekt_id).push(r)});["H","K","Sze","Cs","P","Szo","V"].forEach(w=>{const d=document.createElement("div");d.className="calendar-weekday";d.textContent=w;grid.appendChild(d)});const today=todayIso();for(let d=new Date(b.start);d<=b.end;d.setDate(d.getDate()+1)){const iso=b.iso(d),cell=document.createElement("div");cell.className="calendar-day";if(d.getMonth()+1!==b.mon)cell.classList.add("outside");if(iso===today)cell.classList.add("today");cell.innerHTML=`<div class="calendar-day-number">${d.getDate()}</div><div class="calendar-projects"></div>`;const wrap=cell.querySelector(".calendar-projects"),pmap=byDate.get(iso);if(pmap)[...pmap.entries()].forEach(([pid,items])=>{const p=projectMap[pid];if(!p)return;const chip=document.createElement("button");chip.type="button";chip.className="calendar-chip"+(isLightColor(p.szin)?" light":"");chip.style.background=p.szin||"#0b3d91";chip.textContent=p.rovid_kod||String(p.projekt_neve).slice(0,8).toUpperCase();chip.title=`${p.projekt_neve} • ${items.length} bejegyzés`;chip.onclick=()=>showCalendarDay(iso,byDate.get(iso));wrap.appendChild(chip)});cell.onclick=e=>{if(e.target.classList.contains("calendar-chip"))return;if(byDate.get(iso))showCalendarDay(iso,byDate.get(iso))};grid.appendChild(cell)}renderCalendarLegend()}
function renderCalendarLegend(){const c=$("calendarLegend");if(!c)return;c.innerHTML="";projects.forEach(p=>{const item=document.createElement("div");item.className="legend-item";item.innerHTML=`<span class="legend-swatch" style="background:${escapeHtml(p.szin||"#0b3d91")}"></span><span>${escapeHtml(p.rovid_kod||"")} – ${escapeHtml(p.projekt_neve)}</span>`;c.appendChild(item)})}
function showCalendarDay(date,pmap){const box=$("calendarDayDetails"),title=$("calendarDayTitle"),content=$("calendarDayContent");title.textContent=`${date} – napi részletek`;content.innerHTML="";const workerMap=Object.fromEntries(workers.map(w=>[w.id,w.nev]));[...pmap.entries()].forEach(([pid,items])=>{const p=projects.find(x=>+x.id===+pid);if(!p)return;const section=document.createElement("div");section.className="calendar-detail-project";section.style.borderLeftColor=p.szin||"#0b3d91";section.innerHTML=`<h4>${escapeHtml(p.projekt_neve)} ${p.rovid_kod?`(${escapeHtml(p.rovid_kod)})`:""}</h4>`;items.forEach(r=>{const row=document.createElement("div");row.className="calendar-detail-row";row.innerHTML=`<span>${escapeHtml(workerMap[r.dolgozo_id]||"Ismeretlen")} – ${escapeHtml(r.dijazas_tipusa)}</span><strong>${fmt.format(+r.elszamolt_dij||0)}</strong>`;section.appendChild(row)});content.appendChild(section)});box.classList.remove("hidden");box.scrollIntoView({behavior:"smooth",block:"start"})}
$("calendarPrevBtn").onclick=()=>{$("calendarMonth").value=shiftMonth($("calendarMonth").value,-1);loadCalendar()};$("calendarNextBtn").onclick=()=>{$("calendarMonth").value=shiftMonth($("calendarMonth").value,1);loadCalendar()};$("calendarMonth").onchange=loadCalendar;$("calendarCloseDetails").onclick=()=>$("calendarDayDetails").classList.add("hidden");

boot().catch(e=>{console.error(e);alert("Az alkalmazás nem tudott elindulni: "+e.message)});
