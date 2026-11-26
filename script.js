const DB_NAME = "jahid_personal_space";
const STORE = "items";
const DEFAULT_FOLDERS = ["ব্যক্তিগত", "কাজের ডকুমেন্ট", "ছবি", "অন্যান্য"];
let db, activeFolder = "সব ফাইল", allItems = [];

const $ = (id) => document.getElementById(id);
function toast(message) {
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2600);
}
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, {keyPath:"id", autoIncrement:true});
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function getAll() {
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
  });
}
function save(item) {
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, "readwrite").objectStore(STORE).add(item);
    req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
  });
}
function remove(id) {
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, "readwrite").objectStore(STORE).delete(Number(id));
    req.onsuccess = resolve; req.onerror = () => reject(req.error);
  });
}
function formatSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024*1024) return (bytes/1024).toFixed(1)+" KB";
  return (bytes/1024/1024).toFixed(2)+" MB";
}
function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function fileSymbol(name) {
  const ext = name.split(".").pop().toLowerCase();
  if (["jpg","jpeg","png","gif","webp","heic"].includes(ext)) return "▧";
  if (ext === "pdf") return "PDF";
  return "▤";
}
function render() {
  const folderSet = [...new Set([...DEFAULT_FOLDERS, ...allItems.map(x=>x.folder)])];
  $("folderCount").textContent = folderSet.length;
  $("fileCount").textContent = allItems.length;
  $("storageUsed").textContent = formatSize(allItems.reduce((n,x)=>n+x.size,0));
  $("folders").innerHTML = `<button class="folder ${activeFolder==="সব ফাইল"?"active":""}" data-folder="সব ফাইল"><span class="folder-icon">▦</span><strong>সব ফাইল</strong><small>${allItems.length}টি ফাইল</small></button>` +
    folderSet.map(name => {
      const count = allItems.filter(x=>x.folder===name).length;
      return `<button class="folder ${activeFolder===name?"active":""}" data-folder="${escapeHTML(name)}"><span class="folder-icon">▰</span><strong>${escapeHTML(name)}</strong><small>${count}টি ফাইল</small></button>`;
    }).join("");
  $("currentTitle").textContent = activeFolder;
  const q = $("search").value.trim().toLowerCase();
  const shown = allItems.filter(x=>(activeFolder==="সব ফাইল"||x.folder===activeFolder) && x.name.toLowerCase().includes(q));
  $("files").innerHTML = shown.length ? shown.map(x=>`
    <div class="file-row">
      <div class="file-icon">${fileSymbol(x.name)}</div>
      <div class="file-info"><strong>${escapeHTML(x.name)}</strong><small>${escapeHTML(x.folder)} · ${formatSize(x.size)}</small></div>
      <div class="actions"><button class="small-btn" data-action="open" data-id="${x.id}">খুলুন</button><button class="small-btn" data-action="delete" data-id="${x.id}">মুছুন</button></div>
    </div>`).join("") : `<div class="empty">এখানে এখনো কোনো ফাইল নেই। উপরের “ফাইল আপলোড” বাটনে চাপুন।</div>`;
}
$("folders").addEventListener("click", e => {
  const b=e.target.closest("[data-folder]"); if(!b)return;
  activeFolder=b.dataset.folder; render();
});
$("fileInput").addEventListener("change", async e => {
  const files=[...e.target.files]; if(!files.length)return;
  for(const file of files) {
    await save({name:file.name, size:file.size, type:file.type, folder:activeFolder==="সব ফাইল"?"অন্যান্য":activeFolder, blob:file, added:Date.now()});
  }
  allItems=await getAll(); render(); toast(files.length+"টি ফাইল এই ব্রাউজারে সংরক্ষিত হয়েছে"); e.target.value="";
});
$("addFolder").addEventListener("click",()=>{$("folderName").value="";$("folderDialog").showModal();});
$("folderForm").addEventListener("submit", e=>{
  e.preventDefault(); const name=$("folderName").value.trim(); if(!name)return;
  if([...DEFAULT_FOLDERS,...allItems.map(x=>x.folder)].includes(name)){toast("এই ফোল্ডারটি আগে থেকেই আছে");return;}
  DEFAULT_FOLDERS.push(name); activeFolder=name; $("folderDialog").close(); render(); toast("ফোল্ডার তৈরি হয়েছে");
});
$("search").addEventListener("input",render);
$("files").addEventListener("click",async e=>{
  const b=e.target.closest("[data-action]");if(!b)return;
  const item=allItems.find(x=>x.id===Number(b.dataset.id));if(!item)return;
  if(b.dataset.action==="delete"){
    if(confirm("এই ফাইলটি মুছে ফেলবেন?")){await remove(item.id);allItems=await getAll();render();toast("ফাইল মুছে ফেলা হয়েছে");}
  } else {
    const url=URL.createObjectURL(item.blob);
    const a=document.createElement("a");a.href=url;a.download=item.name;a.target="_blank";document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
});
(async()=>{try{db=await openDB();allItems=await getAll();render();}catch(err){console.error(err);toast("এই ব্রাউজারে ফাইল সংরক্ষণ চালু করা যাচ্ছে না");}})();
