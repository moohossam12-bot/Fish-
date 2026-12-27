/* Fish: independent app. Add Supabase URL and anon key below to enable real accounts. */
const SUPABASE_URL = ""; // Example: https://YOUR-PROJECT.supabase.co
const SUPABASE_ANON_KEY = ""; // Public anon key only; NEVER place service_role key here.
const supabaseReady = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase);
const sb = supabaseReady ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const STORE = {
  habits: "pulse_habits_v1", notes: "pulse_notes_v1", activities: "pulse_activities_v1",
  notifications: "pulse_notifications_v1", settings: "pulse_settings_v1", demoUser: "pulse_demo_user_v1"
};
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
// Works even in browsers/file previews where crypto.randomUUID is unavailable.
const makeId = () => (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function")
  ? globalThis.crypto.randomUUID()
  : `pulse-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 11)}`;
const read = (key, fallback) => { try { const v=JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; } };
const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
let habits = read(STORE.habits, [
  {id:makeId(),name:"قراءة 10 صفحات",frequency:"يوميًا",doneDate:""},
  {id:makeId(),name:"شرب الماء بانتظام",frequency:"يوميًا",doneDate:""},
  {id:makeId(),name:"تعلم شيء جديد",frequency:"أيام الأسبوع",doneDate:""}
]);
let notes = read(STORE.notes, []);
let activities = read(STORE.activities, []);
let notifications = read(STORE.notifications, []);
let settings = {...{name:"",country:"",theme:"dark",inApp:true,language:"ar",profilePhoto:"",accentPalette:"gold",advancedMode:false,uiDensity:"comfortable",motionPreference:"full"},...read(STORE.settings, {})};
let currentUser = null;
let authMode = "login";
let fitnessDone = read("pulse_fitness_done_v1", []);
const STEP_STORE="fish_steps_v1", NUTRITION_STORE="fish_nutrition_custom_v1", FEEDBACK_STORE="fish_feedback_v1";
const stepDay=()=>todayKey();
let stepData=read(STEP_STORE,{date:stepDay(),steps:0,goal:6000,stepLength:75,unit:"km"});
if(stepData.date!==stepDay())stepData={...stepData,date:stepDay(),steps:0};
let stepTracking=false,lastStepFish=0,stepMotionHandler=null;
let nutritionCustom=read(NUTRITION_STORE,[]),nutritionPage=0,nutritionEditing=null;
const nutritionBases=[
 {category:"فطور",items:["شوفان بالحليب والفاكهة","بيض مسلوق مع خبز حبوب كاملة وخيار","زبادي طبيعي مع موز وشوفان","فول مع طماطم وخبز بلدي","جبنة قريش مع خيار وخبز","ساندويتش بيض وخضروات","لبنة مع زيت زيتون وخبز","سموثي زبادي وفاكهة وشوفان","حمص مهروس مع خبز وخضار","توست حبوب كاملة بزبدة الفول السوداني"]},
 {category:"غداء",items:["دجاج مشوي مع أرز وسلطة","عدس مطبوخ مع خبز وسلطة","سمك مشوي مع بطاطس وخضار","فاصوليا مطبوخة مع أرز","لحم مطهو مع خضار وأرز","مكرونة بصلصة الطماطم والعدس","حمص وخضار مشوية مع برغل","أرز بالخضار مع بيض","ساندويتش تونة وخضروات","شوربة خضار مع خبز وجبن"]},
 {category:"عشاء",items:["شوربة عدس مع سلطة","أومليت بالخضروات وخبز","سلطة حمص وخضروات","زبادي مع خيار وخبز","ساندويتش جبن وطماطم","بطاطس بالفرن مع زبادي","سلطة تونة وذرة وخبز","فول خفيف مع خضروات","شوربة دجاج وخضار","جبنة بيضاء مع خضروات وخبز"]},
 {category:"وجبة خفيفة",items:["تفاحة مع حفنة مكسرات","موزة وزبادي","جزر وخيار مع حمص","فاكهة موسمية مقطعة","تمر مع حليب","ذرة مسلوقة","زبادي طبيعي","مكسرات غير مملحة","توست مع جبنة","برتقالة مع حفنة بذور"]}
];
const nutritionExtras=[" مع سلطة خضراء"," مع خضروات موسمية"," مع ثمرة فاكهة"," مع زبادي طبيعي"," مع خبز حبوب كاملة"," مع شوربة خضار"," مع خيار وطماطم"," مع كمية مناسبة من الماء"," مع بديل نباتي للبروتين"," مع ليمون وأعشاب طازجة"];
const nutritionGenerated=Array.from({length:1000},(_,i)=>{const group=nutritionBases[i%nutritionBases.length],item=group.items[Math.floor(i/group.items.length)%group.items.length],extra=nutritionExtras[Math.floor(i/(nutritionBases.reduce((n,g)=>n+g.items.length,0)))%nutritionExtras.length];return {id:`generated-${i+1}`,name:i<40?item:`${item}${extra}`,category:group.category,details:"فكرة عامة قابلة للتعديل. راعِ الحساسية الغذائية واحتياجاتك الشخصية.",generated:true};});
function allNutrition(){return [...nutritionCustom,...nutritionGenerated];}
function renderSteps(){const count=Math.max(0,Number(stepData.steps)||0),goal=Math.max(100,Number(stepData.goal)||6000),meters=count*(Number(stepData.stepLength)||75)/100;const distance=stepData.unit==="mi"?meters/1609.344:meters/1000;$("#stepCount").textContent=count.toLocaleString("en-US");$("#stepDistance").textContent=distance.toFixed(2);$("#stepUnit").textContent=stepData.unit==="mi"?"ميل":"كم";$("#stepGoalLabel").textContent=goal.toLocaleString("en-US");$("#stepProgress").style.width=Math.min(100,count/goal*100)+"%";$("#stepProgressLabel").textContent=`${Math.min(100,Math.round(count/goal*100))}% من هدفك اليومي`;$("#stepGoalInput").value=goal;$("#stepLengthInput").value=stepData.stepLength||75;$("#stepUnitSelect").value=stepData.unit||"km";}
function saveSteps(){stepData.date=stepDay();write(STEP_STORE,stepData);renderSteps();}
function addSteps(n){n=Math.floor(Number(n));if(!Number.isFinite(n)||n<1)return;stepData.steps=Math.min(1000000,Math.max(0,Number(stepData.steps)||0)+n);saveSteps();}
function stopStepTracking(){stepTracking=false;if(stepMotionHandler){window.removeEventListener("devicemotion",stepMotionHandler);stepMotionHandler=null;}$("#startStepTracking").disabled=false;$("#stopStepTracking").disabled=true;$("#stepStatus").textContent="تم إيقاف العد التلقائي. يمكنك إضافة الخطوات يدويًا في أي وقت.";}
async function startStepTracking(){if(!("DeviceMotionEvent" in window)){toast("هذا الجهاز أو المتصفح لا يدعم مستشعر الحركة. استخدم الإضافة اليدوية.","error");return;}try{if(typeof DeviceMotionEvent.requestPermission==="function"){const permission=await DeviceMotionEvent.requestPermission();if(permission!=="granted")throw new Error("permission");}stepTracking=true;lastStepFish=0;stepMotionHandler=e=>{const a=e.accelerationIncludingGravity;if(!a)return;const magnitude=Math.sqrt((a.x||0)**2+(a.y||0)**2+(a.z||0)**2);const now=Date.now();if(magnitude>13.2&&now-lastStepFish>380){lastStepFish=now;addSteps(1);}};window.addEventListener("devicemotion",stepMotionHandler);$("#startStepTracking").disabled=true;$("#stopStepTracking").disabled=false;$("#stepStatus").textContent="العد التلقائي يعمل بشكل تقديري. قد تختلف الدقة حسب الجهاز وطريقة حمله.";}catch{toast("لم يتم السماح بمستشعر الحركة. يمكنك إضافة الخطوات يدويًا.","error");}}
function renderNutrition(){const q=$("#nutritionSearch").value.trim().toLowerCase(),cat=$("#nutritionCategory").value,all=allNutrition();const filtered=all.filter(n=>(cat==="all"||n.category===cat)&&(`${n.name} ${n.details} ${n.category}`).toLowerCase().includes(q));const pageSize=12,maxPage=Math.max(0,Math.ceil(filtered.length/pageSize)-1);nutritionPage=Math.min(nutritionPage,maxPage);const visible=filtered.slice(nutritionPage*pageSize,(nutritionPage+1)*pageSize);$("#nutritionTotal").textContent=all.length.toLocaleString("en-US");$("#nutritionGrid").innerHTML=visible.map(n=>`<article class="nutrition-card"><div class="nutrition-card-top"><span class="category-chip">${escapeHTML(n.category)}</span>${n.generated?'<span class="generated-tag">اقتراح</span>':''}</div><h3>${escapeHTML(n.name)}</h3><p>${escapeHTML(n.details||"فكرة وجبة قابلة للتعديل حسب رغبتك.")}</p>${n.generated?'':`<div class="nutrition-actions"><button type="button" data-nutrition-edit="${escapeHTML(n.id)}">تعديل</button><button type="button" data-nutrition-delete="${escapeHTML(n.id)}">حذف</button></div>`}</article>`).join("")||'<div class="empty-state">لا توجد اقتراحات مطابقة لبحثك.</div>';$("#nutritionPageLabel").textContent=`صفحة ${nutritionPage+1} من ${Math.max(1,Math.ceil(filtered.length/pageSize))}`;$("#nutritionPrev").disabled=nutritionPage===0;$("#nutritionNext").disabled=nutritionPage>=maxPage;}
function openNutritionEditor(item=null){nutritionEditing=item?.id||null;$("#nutritionId").value=item?.id||"";$("#nutritionName").value=item?.name||"";$("#nutritionType").value=item?.category||"فطور";$("#nutritionDetails").value=item?.details||"";$("#nutritionEditor").classList.remove("hidden");$("#nutritionEditor").scrollIntoView({behavior:"smooth",block:"center"});}

const challenges = [
  {id:"walk",icon:"🚶",title:"مشي خفيف",desc:"اختر وقتًا مناسبًا للمشي بوتيرة مريحة.",goal:"10–20 دقيقة",xp:20},
  {id:"stretch",icon:"🧘",title:"استراحة تمدد",desc:"جرّب حركات تمدد لطيفة وتوقف إذا شعرت بألم.",goal:"5–10 دقائق",xp:15},
  {id:"move",icon:"🌿",title:"استراحة حركة",desc:"ابتعد عن الجلوس وتحرك قليلًا خلال يومك.",goal:"5 دقائق",xp:10},
  {id:"bike",icon:"🚲",title:"وقت للدراجة",desc:"نشاط اختياري يناسب قدرتك والبيئة الآمنة حولك.",goal:"حسب قدرتك",xp:25},
  {id:"water",icon:"💧",title:"استراحة ماء",desc:"خذ استراحة واشرب الماء بما يناسب احتياجك.",goal:"استراحة قصيرة",xp:10},
  {id:"rest",icon:"🌙",title:"استعادة النشاط",desc:"خصّص وقتًا للراحة والنوم الكافي.",goal:"وقت هادئ",xp:15}
];
const countries = ["مصر","السعودية","الإمارات","الكويت","قطر","البحرين","عُمان","الأردن","فلسطين","لبنان","العراق","المغرب","الجزائر","تونس","ليبيا","السودان","اليمن","تركيا","فرنسا","ألمانيا","المملكة المتحدة","الولايات المتحدة","كندا","أستراليا","اليابان","الهند","باكستان","إندونيسيا","ماليزيا","البرازيل","أخرى"];
const escapeHTML = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmtDate = value => { try { return new Date(value).toLocaleDateString(settings.language==="ar"?"ar-EG":"en-US",{month:"short",day:"numeric"}); } catch { return ""; } };

function toast(message, type="success") {
  const el=document.createElement("div"); el.className=`toast ${type}`; el.textContent=message; $("#toastRegion").append(el);
  setTimeout(()=>el.remove(),3500);
}
function addNotification(title, message, symbol="✦") {
  if (!settings.inApp) return;
  notifications.unshift({id:makeId(),title,message,symbol,date:new Date().toISOString(),read:false});
  notifications=notifications.slice(0,60); write(STORE.notifications,notifications); renderNotifications();
  if ("Notification" in window && Notification.permission==="granted" && document.hidden) {
    try { new Notification(title,{body:message,tag:"pulse-"+Date.now()}); } catch {}
  }
}
function navigate(page) {
  const target=$("#page-"+page); if(!target) return;
  $$(".page").forEach(p=>p.classList.remove("active-page")); target.classList.add("active-page");
  $$(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  const active=$(`.nav-link[data-page="${page}"]`);
  $("#pageCrumb").textContent=active ? active.textContent.trim().replace(/^\S+\s/,"") : "نظرة عامة";
  $("#sidebar").classList.remove("open");
  window.scrollTo({top:0,behavior:"smooth"});
  if(page==="notifications") renderNotifications();
  if(page==="settings") populateSettings();
  if(page==="feedback") $("#feedbackSuccess").classList.add("hidden");
}
function applyTheme(theme) {
  settings.theme=theme; document.body.classList.toggle("light",theme==="light"); write(STORE.settings,settings);
  $("#themeToggle").textContent=theme==="dark"?"☼":"◐";
  $$("[data-theme-choice]").forEach(b=>b.classList.toggle("selected",b.dataset.themeChoice===theme));
  applyAccent(settings.accentPalette);applyAdvancedSettings();
}
function renderOverview() {
  const done=habits.filter(h=>h.doneDate===todayKey()).length;
  const score=done*10+fitnessDone.length*15+notes.length*2;
  $("#overviewHabits").innerHTML=`${done} <small>/ ${habits.length} اليوم</small>`;
  $("#habitProgressBar").style.width=(habits.length?done/habits.length*100:0)+"%";
  $("#overviewNotes").textContent=notes.length;
  $("#overviewFitness").textContent=fitnessDone.length;
  $("#overviewScore").innerHTML=`${score} <small>نقطة</small>`;
  renderOverviewNotifications();
}
function renderHabits() {
  const done=habits.filter(h=>h.doneDate===todayKey()).length;
  const pct=habits.length?Math.round(done/habits.length*100):0;
  $("#habitSummaryCount").textContent=`${done} / ${habits.length}`;
  $("#habitRing").style.background=`conic-gradient(var(--purple) ${pct*3.6}deg,var(--surface3) 0deg)`;
  $("#habitRingText").textContent=pct+"%";
  $("#habitsList").innerHTML=habits.length?habits.map(h=>`<div class="habit-row ${h.doneDate===todayKey()?"done":""}">
    <input class="habit-check" type="checkbox" data-habit-check="${h.id}" ${h.doneDate===todayKey()?"checked":""} aria-label="إكمال ${escapeHTML(h.name)}">
    <div class="habit-symbol">✓</div><div class="habit-details"><b>${escapeHTML(h.name)}</b><small>${escapeHTML(h.frequency)} · ${h.doneDate===todayKey()?"تم إنجازها اليوم":"لم تُسجّل اليوم"}</small></div>
    <button class="habit-delete" data-habit-delete="${h.id}" aria-label="حذف العادة">×</button></div>`).join(""):`<div class="empty-state panel">لسه مفيش عادات — أضف أول عادة وابدأ بخطوة صغيرة.</div>`;
  renderOverview();
}
function renderNotes() {
  const q=$("#noteSearch").value.trim().toLowerCase();
  const filtered=notes.filter(n=>(n.title+" "+n.body+" "+n.category).toLowerCase().includes(q));
  $("#noteCount").textContent=`${notes.length} ملاحظة`;
  $("#notesGrid").innerHTML=filtered.length?filtered.map(n=>`<article class="note-card"><div class="note-card-top"><span class="category-chip">${escapeHTML(n.category)}</span><time>${fmtDate(n.updatedAt)}</time></div><h3>${escapeHTML(n.title)}</h3><p>${escapeHTML(n.body)}</p><div class="note-actions"><button data-note-edit="${n.id}">تعديل</button><button data-note-delete="${n.id}">حذف</button></div></article>`).join(""):`<div class="empty-state panel" style="grid-column:1/-1">${q?"لا توجد نتائج مطابقة.":"لا توجد ملاحظات بعد. اكتب أول فكرة تحب الاحتفاظ بها."}</div>`;
  renderOverview();
}
function renderFitness() {
  $("#fitnessChallenges").innerHTML=challenges.map(c=>{const done=fitnessDone.includes(c.id);return `<article class="challenge-card ${done?"completed":""}"><div class="challenge-symbol">${c.icon}</div><h3>${c.title}</h3><p>${c.desc}</p><div class="challenge-meta"><span>الهدف: ${c.goal}</span><span>+${c.xp} XP</span></div><button class="primary-button green-button" data-challenge="${c.id}">${done?"✓ اكتمل اليوم":"تسجيل الإنجاز"}</button></article>`}).join("");
  $("#activityHistory").innerHTML=activities.length?activities.slice(0,6).map(a=>`<div class="history-item"><span>↗</span><b>${escapeHTML(a.type)}</b><span>${a.minutes} دقيقة</span><small>${fmtDate(a.date)}</small></div>`).join(""):`<div class="empty-state">سجّل أول نشاط ليظهر هنا.</div>`;
  renderOverview();
}
function renderNotifications() {
  const unread=notifications.filter(n=>!n.read).length;
  $("#unreadCount").textContent=unread; $("#bellPip").classList.toggle("hidden",unread===0);
  $("#allNotifications").innerHTML=notifications.map(n=>`<article class="notification-item ${n.read?"":"unread"}"><div class="notification-symbol">${escapeHTML(n.symbol||"✦")}</div><div><b>${escapeHTML(n.title)}</b><p>${escapeHTML(n.message)}</p><time>${fmtDate(n.date)}</time></div></article>`).join("");
  $("#noNotifications").classList.toggle("hidden",notifications.length>0);
  renderOverviewNotifications();
}
function renderOverviewNotifications() {
  const host=$("#overviewNotifications"); if(!host)return;
  host.innerHTML=notifications.slice(0,3).map(n=>`<article class="notification-item ${n.read?"":"unread"}"><div class="notification-symbol">${escapeHTML(n.symbol||"✦")}</div><div><b>${escapeHTML(n.title)}</b><p>${escapeHTML(n.message)}</p><time>${fmtDate(n.date)}</time></div></article>`).join("")||`<div class="empty-state">لا توجد إشعارات جديدة حتى الآن.</div>`;
}
const COUNTRY_CODES="AF AL DZ AS AD AO AI AQ AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BQ BA BW BV BR IO BN BG BF BI CV KH CM CA KY CF TD CL CN CX CC CO KM CG CD CK CR CI HR CU CW CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FK FO FJ FI FR GF PF TF GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT HM VA HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF MK MP NO OM PK PW PS PA PG PY PE PH PN PL PT PR QA RE RO RU RW BL SH KN LC MF PM VC WS SM ST SA SN RS SC SL SG SX SK SI SB SO ZA GS SS ES LK SD SR SJ SE CH SY TW TJ TZ TH TL TG TK TO TT TN TR TM TC TV UG UA AE GB US UM UY UZ VU VE VN VG VI WF EH YE ZM ZW".split(" ");
const countryNames=new Intl.DisplayNames(["ar"],{type:"region"});
const WORLD_COUNTRIES=COUNTRY_CODES.map(code=>({code,name:countryNames.of(code)})).filter(x=>x.name&&x.name!==x.code).sort((a,b)=>a.name.localeCompare(b.name,"ar"));
const WORLD_LANGUAGES=[ ["ar","العربية"],["en","English"],["ab","Abkhazian"],["aa","Afar"],["af","Afrikaans"],["ak","Akan"],["sq","Albanian"],["am","Amharic"],["hy","Armenian"],["as","Assamese"],["ay","Aymara"],["az","Azerbaijani"],["bm","Bambara"],["eu","Basque"],["be","Belarusian"],["bn","Bengali"],["bs","Bosnian"],["br","Breton"],["bg","Bulgarian"],["my","Burmese"],["ca","Catalan"],["ceb","Cebuano"],["zh","中文 (Chinese)"],["co","Corsican"],["hr","Croatian"],["cs","Czech"],["da","Danish"],["dv","Dhivehi"],["nl","Dutch"],["dz","Dzongkha"],["et","Estonian"],["ee","Ewe"],["fo","Faroese"],["fj","Fijian"],["fil","Filipino"],["fi","Finnish"],["fr","Français"],["fy","Frisian"],["gl","Galician"],["ka","Georgian"],["de","Deutsch"],["el","Ελληνικά (Greek)"],["gu","Gujarati"],["ht","Haitian Creole"],["ha","Hausa"],["he","עברית (Hebrew)"],["hi","हिन्दी (Hindi)"],["hu","Hungarian"],["is","Icelandic"],["ig","Igbo"],["id","Bahasa Indonesia"],["ia","Interlingua"],["iu","Inuktitut"],["ga","Irish"],["it","Italiano"],["ja","日本語 (Japanese)"],["jv","Javanese"],["kn","Kannada"],["ks","Kashmiri"],["kk","Kazakh"],["km","Khmer"],["rw","Kinyarwanda"],["ko","한국어 (Korean)"],["ku","Kurdish"],["ky","Kyrgyz"],["lo","Lao"],["la","Latin"],["lv","Latvian"],["lt","Lithuanian"],["lb","Luxembourgish"],["mk","Macedonian"],["mg","Malagasy"],["ms","Bahasa Melayu"],["ml","Malayalam"],["mt","Maltese"],["mi","Māori"],["mr","Marathi"],["mn","Mongolian"],["ne","Nepali"],["no","Norsk"],["or","Odia"],["om","Oromo"],["ps","Pashto"],["fa","فارسی (Persian)"],["pl","Polski"],["pt","Português"],["pa","Punjabi"],["qu","Quechua"],["ro","Română"],["ru","Русский"],["sm","Samoan"],["sa","Sanskrit"],["gd","Scottish Gaelic"],["sr","Српски (Serbian)"],["sn","Shona"],["sd","Sindhi"],["si","Sinhala"],["sk","Slovak"],["sl","Slovenian"],["so","Somali"],["es","Español"],["su","Sundanese"],["sw","Kiswahili"],["sv","Svenska"],["tg","Tajik"],["ta","தமிழ் (Tamil)"],["tt","Tatar"],["te","తెలుగు (Telugu)"],["th","ไทย (Thai)"],["bo","Tibetan"],["ti","Tigrinya"],["to","Tongan"],["tr","Türkçe"],["tk","Turkmen"],["uk","Українська"],["ur","اردو (Urdu)"],["ug","Uyghur"],["uz","Oʻzbek"],["vi","Tiếng Việt"],["cy","Welsh"],["wo","Wolof"],["xh","Xhosa"],["yi","Yiddish"],["yo","Yorùbá"],["zu","Zulu"] ];
function populateWorldLists(){const country=$("#countrySelect"),language=$("#languageSelect");if(country.options.length<=1){country.innerHTML='<option value="">اختر الدولة</option>'+WORLD_COUNTRIES.map(x=>`<option value="${x.code}">${x.name}</option>`).join("");}if(language.options.length<=2){language.innerHTML=WORLD_LANGUAGES.map(([code,name])=>`<option value="${code}">${name}</option>`).join("");}}
function applyAccent(palette=settings.accentPalette||"gold"){const colors={gold:["#d6ad52","#9c7424","#f0d98c"],emerald:["#35b887","#167955","#8ce8c1"],ocean:["#55a8e8","#27649b","#a6d9ff"],rose:["#df829c","#a74362","#ffc1d1"],violet:["#a478ff","#7040d6","#d5c0ff"]};const c=colors[palette]||colors.gold;document.documentElement.style.setProperty("--purple",c[0]);document.documentElement.style.setProperty("--purple2",c[1]);document.documentElement.style.setProperty("--accent-light",c[2]);document.body.dataset.palette=palette;}
function applyAdvancedSettings(){document.body.classList.toggle("advanced-mode",!!settings.advancedMode);document.body.classList.toggle("compact-ui",settings.uiDensity==="compact");document.body.classList.toggle("reduce-motion",settings.motionPreference==="reduced");$("#advancedModeDetails").classList.toggle("hidden",!settings.advancedMode);}
function populateSettings() {
  populateWorldLists();

  $("#displayName").value=settings.name||"";
  $("#countrySelect").value=settings.country||"";
  $("#languageSelect").value=settings.language||"ar";
  $("#accentPalette").value=settings.accentPalette||"gold";$("#advancedModeToggle").checked=!!settings.advancedMode;$("#uiDensity").value=settings.uiDensity||"comfortable";$("#motionPreference").value=settings.motionPreference||"full";$("#advancedModeDetails").classList.toggle("hidden",!settings.advancedMode);
  $("#inAppNotifications").checked=settings.inApp!==false;
  $("#accountStatus").textContent=currentUser?`مسجل الدخول: ${currentUser.email||""}`:"أنت تستخدم النسخة التجريبية المحلية.";
  $("#settingsAuthButton").classList.toggle("hidden",!!currentUser);
  $("#logoutButton").classList.toggle("hidden",!currentUser);
  $$("[data-theme-choice]").forEach(b=>b.classList.toggle("selected",b.dataset.themeChoice===settings.theme));
}
function updateProfile() {
  const name=settings.name||currentUser?.email?.split("@")[0]||"زائر Fish";
  $("#sideName").textContent=name; $("#sideEmail").textContent=currentUser?.email||settings.country||"وضع تجريبي";
  const initial=(name.trim()[0]||"F").toUpperCase();for(const el of [$("#sideAvatar"),$("#topAvatar"),$("#profilePhotoPreview")]){if(!el)continue;el.textContent="";el.style.backgroundImage=settings.profilePhoto?`url("${settings.profilePhoto}")` : "none";el.classList.toggle("has-profile-photo",!!settings.profilePhoto);if(!settings.profilePhoto)el.textContent=initial;}
}
function openAuth(mode="login") {
  authMode=mode; $("#authModal").classList.remove("hidden");
  $$(".auth-tab").forEach(b=>b.classList.toggle("active",b.dataset.authMode===mode));
  $("#authTitle").textContent=mode==="login"?"أهلًا بعودتك":"أنشئ حسابك";
  $("#authDescription").textContent=mode==="login"?"سجّل الدخول لحسابك لمتابعة رحلتك.":"أنشئ حسابًا لتبدأ رحلتك على Fish.";
  $("#authSubmit").textContent=mode==="login"?"تسجيل الدخول":"إنشاء حساب";
  $("#authPassword").autocomplete=mode==="login"?"current-password":"new-password";
}
async function refreshAuth() {
  if(!sb){ currentUser=read(STORE.demoUser,null); updateProfile(); populateSettings(); return; }
  const {data:{session}}=await sb.auth.getSession(); currentUser=session?.user||null; updateProfile(); populateSettings();
  sb.auth.onAuthStateChange((_event,session)=>{currentUser=session?.user||null;updateProfile();populateSettings();});
}
function closeNoteEditor(){ $("#noteEditor").classList.add("hidden"); $("#noteForm").reset(); $("#noteId").value=""; $("#noteEditorTitle").textContent="ملاحظة جديدة"; }
function initCountries(){ populateWorldLists(); }

document.addEventListener("click", async e=>{
  const nav=e.target.closest("[data-page]"); if(nav){navigate(nav.dataset.page);return;}
  const go=e.target.closest("[data-goto]"); if(go){navigate(go.dataset.goto);return;}
  const check=e.target.closest("[data-habit-check]"); if(check){const h=habits.find(x=>x.id===check.dataset.habitCheck);if(h){h.doneDate=check.checked?todayKey():"";write(STORE.habits,habits);renderHabits();if(check.checked){toast("عاش! تم تسجيل إنجاز العادة.");addNotification("عادة مكتملة",`أكملت عادة: ${h.name}`,"✓");}}return;}
  const delHabit=e.target.closest("[data-habit-delete]");if(delHabit){habits=habits.filter(h=>h.id!==delHabit.dataset.habitDelete);write(STORE.habits,habits);renderHabits();toast("تم حذف العادة.");return;}
  const challenge=e.target.closest("[data-challenge]");if(challenge){const id=challenge.dataset.challenge;if(!fitnessDone.includes(id)){fitnessDone.push(id);write("pulse_fitness_done_v1",fitnessDone);renderFitness();toast("تم تسجيل الإنجاز!");addNotification("إنجاز جديد","سجلت تحديًا جديدًا في FitQuest.","↗");}return;}
  const edit=e.target.closest("[data-note-edit]");if(edit){const n=notes.find(x=>x.id===edit.dataset.noteEdit);if(n){$("#noteId").value=n.id;$("#noteTitle").value=n.title;$("#noteCategory").value=n.category;$("#noteBody").value=n.body;$("#noteEditorTitle").textContent="تعديل الملاحظة";$("#noteEditor").classList.remove("hidden");$("#noteEditor").scrollIntoView({behavior:"smooth",block:"center"});}return;}
  const delNote=e.target.closest("[data-note-delete]");if(delNote&&confirm("هل تريد حذف هذه الملاحظة؟")){notes=notes.filter(n=>n.id!==delNote.dataset.noteDelete);write(STORE.notes,notes);renderNotes();toast("تم حذف الملاحظة.");return;}
  const editNutrition=e.target.closest("[data-nutrition-edit]");if(editNutrition){const item=nutritionCustom.find(n=>n.id===editNutrition.dataset.nutritionEdit);if(item)openNutritionEditor(item);return;}
  const delNutrition=e.target.closest("[data-nutrition-delete]");if(delNutrition&&confirm("هل تريد حذف اقتراح التغذية ده؟")){nutritionCustom=nutritionCustom.filter(n=>n.id!==delNutrition.dataset.nutritionDelete);write(NUTRITION_STORE,nutritionCustom);renderNutrition();toast("تم حذف الاقتراح.");return;}
  const auth=e.target.closest("[data-auth-mode]");if(auth){openAuth(auth.dataset.authMode);return;}
  const theme=e.target.closest("[data-theme-choice]");if(theme){applyTheme(theme.dataset.themeChoice);return;}
});
$("#profilePhotoInput").addEventListener("change",e=>{const file=e.target.files?.[0];if(!file)return;if(!file.type.startsWith("image/")){toast("اختار ملف صورة صالح.","error");return;}if(file.size>2*1024*1024){toast("حجم الصورة لازم يكون أقل من 2 ميجابايت.","error");e.target.value="";return;}const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{const canvas=document.createElement("canvas"),max=320,scale=Math.min(1,max/Math.max(img.width,img.height));canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);settings.profilePhoto=canvas.toDataURL("image/jpeg",.82);write(STORE.settings,settings);updateProfile();toast("تم تحديث صورة الملف الشخصي.");};img.src=reader.result;};reader.readAsDataURL(file);});
$("#removeProfilePhoto").addEventListener("click",()=>{settings.profilePhoto="";write(STORE.settings,settings);updateProfile();$("#profilePhotoInput").value="";toast("تمت إزالة صورة الملف الشخصي.");});
$("#accentPalette").addEventListener("change",e=>{settings.accentPalette=e.target.value;write(STORE.settings,settings);applyAccent(settings.accentPalette);toast("تم تطبيق لون الواجهة.");});
$("#advancedModeToggle").addEventListener("change",e=>{settings.advancedMode=e.target.checked;write(STORE.settings,settings);applyAdvancedSettings();toast(settings.advancedMode?"تم تفعيل الوضع المتطور.":"تم إيقاف الوضع المتطور.");});
$("#saveAdvancedSettings").addEventListener("click",()=>{settings.uiDensity=$("#uiDensity").value;settings.motionPreference=$("#motionPreference").value;write(STORE.settings,settings);applyAdvancedSettings();toast("تم حفظ الإعدادات المتقدمة.");});
$("#themeToggle").addEventListener("click",()=>applyTheme(settings.theme==="dark"?"light":"dark"));
$("#menuToggle").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));
$("#bellButton").addEventListener("click",()=>navigate("notifications"));
$("#profileQuick").addEventListener("click",()=>navigate("settings"));
$("#authButton").addEventListener("click",()=>currentUser?navigate("settings"):openAuth());
$("#settingsAuthButton").addEventListener("click",()=>openAuth());
$("#closeAuthModal").addEventListener("click",()=>$("#authModal").classList.add("hidden"));
$("#authModal").addEventListener("click",e=>{if(e.target.id==="authModal")$("#authModal").classList.add("hidden");});
$("#newHabitButton").addEventListener("click",()=>{$("#habitEditor").classList.toggle("hidden");$("#habitName").focus();});
$("#cancelHabit").addEventListener("click",()=>{$("#habitEditor").classList.add("hidden");$("#habitForm").reset();});
$("#habitForm").addEventListener("submit",e=>{e.preventDefault();const name=$("#habitName").value.trim();if(!name)return;habits.push({id:makeId(),name,frequency:$("#habitFrequency").value,doneDate:""});write(STORE.habits,habits);renderHabits();$("#habitForm").reset();$("#habitEditor").classList.add("hidden");toast("تمت إضافة العادة.");addNotification("عادة جديدة",`أضفت عادة: ${name}`,"◉");});
$("#newNoteButton").addEventListener("click",()=>{$("#noteEditor").classList.remove("hidden");$("#noteTitle").focus();});
$("#closeNoteEditor").addEventListener("click",closeNoteEditor);$("#cancelNote").addEventListener("click",closeNoteEditor);
$("#noteForm").addEventListener("submit",e=>{e.preventDefault();const id=$("#noteId").value;const item={id:id||makeId(),title:$("#noteTitle").value.trim(),category:$("#noteCategory").value,body:$("#noteBody").value.trim(),updatedAt:new Date().toISOString()};if(!item.title||!item.body)return;if(id)notes=notes.map(n=>n.id===id?item:n);else notes.unshift(item);write(STORE.notes,notes);renderNotes();closeNoteEditor();toast("تم حفظ الملاحظة.");addNotification("تم حفظ الملاحظة",`تم حفظ: ${item.title}`,"▤");});
$("#noteSearch").addEventListener("input",renderNotes);
$("#activityForm").addEventListener("submit",e=>{e.preventDefault();const minutes=Number($("#activityMinutes").value);if(!Number.isFinite(minutes)||minutes<1||minutes>600){toast("أدخل مدة من 1 إلى 600 دقيقة.", "error");return;}activities.unshift({id:makeId(),type:$("#activityType").value,minutes,date:new Date().toISOString()});write(STORE.activities,activities);renderFitness();toast("تم تسجيل نشاطك.");addNotification("تم تسجيل نشاط",`سجلت ${minutes} دقيقة من ${$("#activityType").value}.`,"↗");$("#activityMinutes").value=15;});
$("#startStepTracking").addEventListener("click",startStepTracking);$("#stopStepTracking").addEventListener("click",stopStepTracking);$("#addManualSteps").addEventListener("click",()=>{const n=Number($("#manualSteps").value);if(!Number.isInteger(n)||n<1||n>100000){toast("أدخل عدد خطوات بين 1 و100000.","error");return;}addSteps(n);toast("تمت إضافة الخطوات.");});$("#saveStepSettings").addEventListener("click",()=>{stepData.goal=Math.max(100,Math.min(100000,Number($("#stepGoalInput").value)||6000));stepData.stepLength=Math.max(20,Math.min(150,Number($("#stepLengthInput").value)||75));stepData.unit=$("#stepUnitSelect").value;saveSteps();toast("تم حفظ إعدادات عداد الخطوات.");});
$("#addNutritionButton").addEventListener("click",()=>openNutritionEditor());$("#cancelNutrition").addEventListener("click",()=>{$("#nutritionEditor").classList.add("hidden");$("#nutritionForm").reset();});$("#nutritionSearch").addEventListener("input",()=>{nutritionPage=0;renderNutrition();});$("#nutritionCategory").addEventListener("change",()=>{nutritionPage=0;renderNutrition();});$("#nutritionPrev").addEventListener("click",()=>{nutritionPage=Math.max(0,nutritionPage-1);renderNutrition();});$("#nutritionNext").addEventListener("click",()=>{nutritionPage++;renderNutrition();});$("#nutritionForm").addEventListener("submit",e=>{e.preventDefault();const id=$("#nutritionId").value,item={id:id||makeId(),name:$("#nutritionName").value.trim(),category:$("#nutritionType").value,details:$("#nutritionDetails").value.trim(),generated:false};if(!item.name)return;if(id)nutritionCustom=nutritionCustom.map(n=>n.id===id?item:n);else nutritionCustom.unshift(item);write(NUTRITION_STORE,nutritionCustom);$("#nutritionEditor").classList.add("hidden");$("#nutritionForm").reset();nutritionPage=0;renderNutrition();toast("تم حفظ اقتراح التغذية.");});
$("#feedbackForm").addEventListener("submit",async e=>{e.preventDefault();const rating=Number(e.currentTarget.querySelector('input[name="rating"]:checked')?.value||0);if(!rating){toast("اختار تقييمك الأول.","error");return;}const response={id:makeId(),rating,liked:[...e.currentTarget.querySelectorAll('input[name="liked"]:checked')].map(x=>x.value),disliked:[...e.currentTarget.querySelectorAll('input[name="disliked"]:checked')].map(x=>x.value),wish:$("#feedbackWish").value.trim(),comment:$("#feedbackComment").value.trim(),createdAt:new Date().toISOString()};let feedbackMessage="تم حفظ رأيك على هذا الجهاز فقط. لعرض ردود كل المستخدمين، اربط Supabase وشغّل مخطط قاعدة البيانات.";if(sb){try{const {error}=await sb.from("fish_feedback").insert({user_id:currentUser?.id||null,rating:response.rating,liked:response.liked,disliked:response.disliked,wish:response.wish,comment:response.comment});if(error)throw error;feedbackMessage="تم إرسال رأيك بنجاح، شكرًا لمساعدتنا على تطوير Fish!";}catch{const saved=read(FEEDBACK_STORE,[]);saved.unshift(response);write(FEEDBACK_STORE,saved);feedbackMessage="تعذر الإرسال إلى قاعدة البيانات؛ تم حفظ الإجابة محليًا على هذا الجهاز.";}}else{const saved=read(FEEDBACK_STORE,[]);saved.unshift(response);write(FEEDBACK_STORE,saved);}$("#feedbackSuccess").classList.remove("hidden");$("#feedbackSuccessText").textContent=feedbackMessage;e.currentTarget.reset();toast("شكرًا لمشاركة رأيك!");});
$("#profileForm").addEventListener("submit",e=>{e.preventDefault();settings.name=$("#displayName").value.trim();settings.country=$("#countrySelect").value;settings.language=$("#languageSelect").value;write(STORE.settings,settings);updateProfile();toast("تم حفظ إعداداتك.");addNotification("تم تحديث الملف الشخصي","تم حفظ إعدادات حسابك.","⚙");});
$("#inAppNotifications").addEventListener("change",e=>{settings.inApp=e.target.checked;write(STORE.settings,settings);toast(settings.inApp?"تم تفعيل الإشعارات داخل التطبيق.":"تم إيقاف الإشعارات داخل التطبيق.");});
$("#enableBrowserNotifications").addEventListener("click",async()=>{if(!("Notification" in window)){toast("المتصفح لا يدعم إشعارات النظام.","error");return;}try{const permission=await Notification.requestPermission();toast(permission==="granted"?"تم تفعيل إشعارات المتصفح.": "لم يتم السماح بالإشعارات.","");if(permission==="granted")new Notification("Fish",{body:"الإشعارات جاهزة!"});}catch{toast("تعذّر تفعيل الإشعارات في هذا المتصفح.","error");}});
$("#markAllRead").addEventListener("click",()=>{notifications=notifications.map(n=>({...n,read:true}));write(STORE.notifications,notifications);renderNotifications();toast("تم تحديد الإشعارات كمقروءة.");});
$("#logoutButton").addEventListener("click",async()=>{if(sb)await sb.auth.signOut();else localStorage.removeItem(STORE.demoUser);currentUser=null;updateProfile();populateSettings();toast("تم تسجيل الخروج.");});
$("#authForm").addEventListener("submit",async e=>{
  e.preventDefault();const email=$("#authEmail").value.trim(),password=$("#authPassword").value;
  if(sb){
    const result=authMode==="login"?await sb.auth.signInWithPassword({email,password}):await sb.auth.signUp({email,password});
    if(result.error){toast(result.error.message,"error");return;}
    currentUser=result.data.user||null;updateProfile();populateSettings();$("#authModal").classList.add("hidden");
    toast(authMode==="login"?"تم تسجيل الدخول.":"تم إنشاء الحساب. تحقق من بريدك إذا طلب Supabase ذلك.");
  } else {
    const demo={email,name:settings.name||email.split("@")[0],demo:true};write(STORE.demoUser,demo);currentUser=demo;settings.name=settings.name||demo.name;write(STORE.settings,settings);updateProfile();populateSettings();$("#authModal").classList.add("hidden");
    toast("تم الدخول للوضع التجريبي على هذا الجهاز فقط.");
  }
});
$("#year").textContent=new Date().getFullYear();
initCountries();
applyTheme(settings.theme||"dark");applyAccent(settings.accentPalette||"gold");applyAdvancedSettings();populateWorldLists();
renderHabits();renderNotes();renderFitness();renderNotifications();renderSteps();renderNutrition();updateProfile();
refreshAuth();
$("#todayLabel").textContent=new Date().toLocaleDateString("ar-EG",{weekday:"long",month:"long",day:"numeric"});
if(!read("pulse_welcome_notified_v1",false)){addNotification("مرحبًا بك في Fish","ابدأ بإضافة عادة أو كتابة ملاحظة أو تسجيل نشاط.","✦");write("pulse_welcome_notified_v1",true);}
if(!supabaseReady){$("#authHelp").textContent="وضع تجريبي: الحساب محلي على هذا الجهاز فقط. لتسجيل دخول حقيقي من أجهزة مختلفة، أضف إعدادات Supabase كما هو موضح في README.";}
