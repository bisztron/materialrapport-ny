const $ = id => document.getElementById(id);
const STORE = "materialrapport.v1";
let reportId = crypto.randomUUID();
let reports = JSON.parse(localStorage.getItem(STORE) || "[]");
let debounce;
const PRODUCT_STORE = "materialrapport.products.v1";
let productCatalog = JSON.parse(localStorage.getItem(PRODUCT_STORE) || "{}");
// SEG product lookups are cached locally after a successful search.
const SEG_WORKER_URL = "https://mute-art-946d.bisztron.workers.dev/";
// Discard obsolete Ahlsell lookup URLs so those E-numbers are refreshed from SEG.
for (const [eno, product] of Object.entries(productCatalog)) {
  if ((product.url || "").includes("ahlsell.se")) delete productCatalog[eno];
}
localStorage.setItem(PRODUCT_STORE, JSON.stringify(productCatalog));
const fields = ["date","technician","jobNumber","serviceCar","serviceReason","parkingFee","workDescription","invoiceReady","invoiceReason","taxReduction"];
function updateEmailSubject(){const job=($("jobNumber")?.value||"").trim();const preview=$("emailSubjectPreview");if(preview)preview.textContent=job?`Material redovisning för uppdragsnr ${job}`:"Material redovisning för uppdragsnr [saknas]";}
function today(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;}
function materialRow(item={}) {
  const row=document.createElement("div"); row.className="material-row";
  row.innerHTML=`<div class="material-eno-wrap"><input aria-label="E-nummer" class="material-eno" placeholder="E-nummer" inputmode="numeric" value="${esc(item.eno||"")}"><button type="button" class="lookup-product secondary" title="Slå upp E-nummer">Sök</button></div><div class="material-name-wrap"><input aria-label="Material" class="material-name" placeholder="Material / benämning" value="${esc(item.name||"")}"><small class="product-meta"></small></div><input aria-label="Antal" type="number" min="0" step="any" placeholder="Antal" value="${esc(item.qty||"")}"><select aria-label="Uttag"><option value="">Välj uttag</option><option value="Från bilen">Från bilen</option><option value="Från grossist">Från grossist</option></select><button type="button" class="remove" aria-label="Ta bort rad">×</button>`;
  row.children[3].value=item.source||"";
  row.querySelectorAll("input,select").forEach(el=>el.addEventListener("input",()=>{ensureBlankRow();scheduleSave();}));
  const enoInput=row.querySelector('.material-eno');
  const nameInput=row.querySelector('.material-name');
  const meta=row.querySelector('.product-meta');
  const lookup=row.querySelector('.lookup-product');
  function applyProduct(product){nameInput.value=product.name||nameInput.value;meta.textContent=[product.brand,product.article].filter(Boolean).join(' · ');row.dataset.productUrl=product.url||'';scheduleSave();}
  async function lookupProduct(){
    const eno=enoInput.value.replace(/\D/g,"");
    if(!/^\d{7}$/.test(eno)){meta.textContent="Ange ett E-nummer med 7 siffror.";enoInput.focus();return;}
    enoInput.value=eno;
    if(productCatalog[eno]){applyProduct(productCatalog[eno]);meta.textContent += " · Sparad lokalt";return;}
    lookup.disabled=true;lookup.textContent="Söker…";meta.textContent="Söker i SEG:s E-nummersökning…";
    try{
      const response=await fetch(`${SEG_WORKER_URL}?eno=${encodeURIComponent(eno)}`,{method:"GET",headers:{Accept:"application/json"}});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error||"Sökningen misslyckades.");
      if(!result.found){meta.textContent="Ingen träff i SEG. Du kan fylla i materialnamnet manuellt.";return;}
      const product={name:result.name||"",brand:result.brand||"",article:result.articleNumber||"",url:result.url||""};
      productCatalog[eno]=product;localStorage.setItem(PRODUCT_STORE,JSON.stringify(productCatalog));applyProduct(product);
      meta.textContent=[product.brand,product.article].filter(Boolean).join(" · ") || "Hämtad från SEG";
    }catch(error){meta.textContent=error.message||"Kunde inte nå SEG. Fyll i benämningen manuellt.";}
    finally{lookup.disabled=false;lookup.textContent="Sök";}
  }
  lookup.addEventListener('click',lookupProduct);
  enoInput.addEventListener('keydown',event=>{if(event.key==="Enter"){event.preventDefault();lookupProduct();}});
  enoInput.addEventListener('change',()=>{const eno=enoInput.value.replace(/\D/g,"");if(productCatalog[eno])applyProduct(productCatalog[eno]);});
  nameInput.addEventListener('change',()=>{
    const eno=enoInput.value.trim(), name=nameInput.value.trim();
    if(eno&&name){productCatalog[eno]={...(productCatalog[eno]||{}),name};localStorage.setItem(PRODUCT_STORE,JSON.stringify(productCatalog));}
  });
  if(item.eno&&productCatalog[item.eno]&&!item.name)applyProduct(productCatalog[item.eno]);
  row.querySelector(".remove").addEventListener("click",()=>{row.remove();ensureBlankRow();scheduleSave();});
  $("materials").append(row);
}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function getMaterials(){return [...$("materials").children].map(r=>({eno:r.querySelector(".material-eno")?.value.trim()||"",name:r.querySelector(".material-name")?.value.trim()||"",qty:r.querySelector('input[aria-label="Antal"]')?.value||"",source:r.querySelector('select[aria-label="Uttag"]')?.value||""})).filter(x=>x.eno||x.name||x.qty||x.source);}
function ensureBlankRow(){const rows=[...$("materials").children];if(!rows.length||[...rows.at(-1).querySelectorAll("input")].some(i=>i.value.trim())||rows.at(-1).querySelector("select").value)materialRow();}
function collect(){const data={id:reportId,updated:new Date().toISOString(),materials:getMaterials()};fields.forEach(k=>data[k]=$(k).value);return data;}
function setConditional(){ $("serviceReasonWrap").classList.toggle("hidden",$("serviceCar").value!=="Nej");$("invoiceReasonWrap").classList.toggle("hidden",$("invoiceReady").value!=="Nej");}
function save(){const d=collect();const ix=reports.findIndex(x=>x.id===reportId);if(ix>=0)reports[ix]=d;else reports.unshift(d);localStorage.setItem(STORE,JSON.stringify(reports));$("saveState").textContent="Sparat";renderHistory();}
function scheduleSave(){$("saveState").textContent="Sparar…";clearTimeout(debounce);debounce=setTimeout(save,300);}
function load(d){reportId=d.id;fields.forEach(k=>$(k).value=d[k]??"");updateEmailSubject();$("materials").innerHTML="";(d.materials||[]).forEach(materialRow);ensureBlankRow();setConditional();$("saveState").textContent="Rapport öppnad";}
function newReport(){save();reportId=crypto.randomUUID();fields.forEach(k=>$(k).value="");updateEmailSubject();$("date").value=today();$("taxReduction").value="Ingen";$("materials").innerHTML="";materialRow();setConditional();scheduleSave();window.scrollTo({top:0,behavior:"smooth"});}
function renderHistory(){const el=$("historyList");el.innerHTML="";const list=reports.filter(r=>r.id!==reportId);if(!list.length){el.innerHTML='<p class="muted">Inga tidigare rapporter ännu.</p>';return;}list.forEach(r=>{const item=document.createElement("div");item.className="history-item";const label=document.createElement("span");label.textContent=`${r.date||"Utan datum"} · ${r.jobNumber||"Inget uppdragsnummer"} · ${r.technician||"Ingen montör"}`;const btn=document.createElement("button");btn.className="secondary";btn.textContent="Öppna";btn.onclick=()=>load(r);item.append(label,btn);el.append(item);});}
function pdfHtml(d){const rows=d.materials.map(m=>`<tr><td>${esc(m.eno)}</td><td>${esc(m.name)}</td><td>${esc(m.qty)}</td><td>${esc(m.source)}</td></tr>`).join("");const date=d.date?new Date(d.date+"T12:00:00").toLocaleDateString("sv-SE",{day:"numeric",month:"long",year:"numeric"}):"";return `<!doctype html><html lang="sv"><meta charset="utf-8"><title>MATERIALREDOVISNING</title><style>body{font:12px Arial;color:#172b3a;margin:35px}h1{font-size:22px;letter-spacing:1px;margin:0}h2{font-size:14px;margin:24px 0 8px;border-bottom:1px solid #9aabb4;padding-bottom:5px}.sub{color:#657984;margin:6px 0 25px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.field{margin:7px 0}.k{font-size:10px;text-transform:uppercase;color:#647783}.v{margin-top:3px;white-space:pre-wrap}table{width:100%;border-collapse:collapse;margin-top:8px}th,td{text-align:left;padding:8px;border-bottom:1px solid #dce4e8}th{background:#edf2f4;font-size:10px;text-transform:uppercase}.foot{margin-top:30px;color:#778791;font-size:10px}</style><h1>MATERIALREDOVISNING</h1><p class="sub">Material och arbetsredovisning per arbetstillfälle</p><div class="grid">${field("Datum",date)}${field("Montör",d.technician)}${field("Uppdragsnummer",d.jobNumber)}${field("Servicebil",d.serviceCar)}${d.serviceCar==="Nej"?field("Anledning till att servicebil inte används",d.serviceReason):""}${field("Parkeringsavgift",d.parkingFee ? `${d.parkingFee} kr` : "0 kr")}</div><h2>Arbetsförklaring</h2>${field("Utfört arbete",d.workDescription)}${field("Faktureringsklart",d.invoiceReady)}${d.invoiceReady==="Nej"?field("Anledning",d.invoiceReason):""}<h2>Skattereduktion</h2>${field("Typ",d.taxReduction)}<h2>Materialförteckning</h2><table><thead><tr><th>E-nummer</th><th>Material</th><th>Antal</th><th>Uttag</th></tr></thead><tbody>${rows}</tbody></table><p class="foot">Materialrapport · Skapad ${new Date().toLocaleString("sv-SE")}</p></html>`;function field(k,v){return `<div class="field"><div class="k">${k}</div><div class="v">${esc(v||"—")}</div></div>`;}}
function buildPdfBlob(d){
  if(!window.jspdf?.jsPDF) throw new Error("PDF-biblioteket kunde inte laddas. Kontrollera internetanslutningen och ladda om sidan.");
  const {jsPDF}=window.jspdf; const doc=new jsPDF({unit:"mm",format:"a4"});
  const left=16; let y=18;
  doc.setFont("helvetica","bold");doc.setFontSize(18);doc.text("MATERIALREDOVISNING",left,y);y+=7;
  doc.setFont("helvetica","normal");doc.setFontSize(10);doc.text("Material och arbetsredovisning per arbetstillfälle",left,y);y+=10;
  const date=d.date?new Date(d.date+"T12:00:00").toLocaleDateString("sv-SE",{day:"numeric",month:"long",year:"numeric"}):"—";
  const info=[
    ["Datum",date],["Montör",d.technician||"—"],["Uppdragsnummer",d.jobNumber||"—"],
    ["Servicebil",d.serviceCar||"—"],
    ...(d.serviceCar==="Nej"?[["Anledning till att servicebil inte används",d.serviceReason||"—"]]:[]),
    ["Parkeringsavgift",`${d.parkingFee||"0"} kr`]
  ];
  doc.autoTable({startY:y,head:[["Grunduppgifter",""]],body:info,theme:"grid",styles:{fontSize:9,cellPadding:2.5},headStyles:{fillColor:[23,43,58]}});
  y=doc.lastAutoTable.finalY+8;
  const work=[
    ["Utfört arbete",d.workDescription||"—"],["Faktureringsklart",d.invoiceReady||"—"],
    ...(d.invoiceReady==="Nej"?[["Anledning",d.invoiceReason||"—"]]:[])
  ];
  doc.autoTable({startY:y,head:[["Arbetsförklaring",""]],body:work,theme:"grid",styles:{fontSize:9,cellPadding:2.5},headStyles:{fillColor:[23,43,58]}});
  y=doc.lastAutoTable.finalY+8;
  doc.autoTable({startY:y,head:[["Skattereduktion",""]],body:[["Typ",d.taxReduction||"Ingen"]],theme:"grid",styles:{fontSize:9,cellPadding:2.5},headStyles:{fillColor:[23,43,58]}});
  y=doc.lastAutoTable.finalY+8;
  const rows=d.materials.map(m=>[m.eno||"",m.name||"",m.qty||"",m.source||""]);
  doc.autoTable({startY:y,head:[["E-nummer","Material","Antal","Uttag"]],body:rows.length?rows:[["","","",""]],theme:"grid",styles:{fontSize:8,cellPadding:2.2},headStyles:{fillColor:[23,43,58]}});
  const pages=doc.getNumberOfPages();
  for(let p=1;p<=pages;p++){doc.setPage(p);doc.setFontSize(8);doc.setTextColor(110);doc.text(`Materialrapport · Sida ${p} av ${pages}`,left,287);}
  return doc.output("blob");
}
async function sharePdf(){
  const d=collect();
  const recipient=$("emailRecipient")?.value.trim()||"";
  if(recipient&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)){
    alert("Ange en giltig e-postadress.");
    return;
  }
  const jobNumber=(d.jobNumber||"").trim();
  if(!jobNumber){
    alert("Fyll i uppdragsnummer först. Det används i ämnesraden.");
    $("jobNumber")?.focus();
    return;
  }
  const subject=`Material redovisning för uppdragsnr ${jobNumber}`;
  const body=`${subject}\n\nDokumentet avser åtgånget material för ovanstående uppdrag.\n\nSe bifogad materialrapport.`;
  try{
    const blob=buildPdfBlob(d);
    const filename=`Materialredovisning-${jobNumber}.pdf`;
    const file=new File([blob],filename,{type:"application/pdf"});

    // Native share attaches the actual PDF file when the browser/device supports file sharing.
    if(navigator.share && navigator.canShare && navigator.canShare({files:[file]})){
      await navigator.share({files:[file],title:subject,text:body});
      return;
    }

    // Fallback: browsers without file sharing download the PDF and open a prefilled email.
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url;
    a.download=filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
    const mailto=`mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body+"\n\nBifoga den nedladdade PDF-filen: "+filename)}`;
    setTimeout(()=>{ window.location.href=mailto; },500);
    alert("Den här webbläsaren kan inte bifoga PDF automatiskt. PDF-filen laddas ner och mejlet öppnas – bifoga filen innan du skickar.");
  }catch(e){
    if(e.name==="AbortError") return;
    alert("Kunde inte dela PDF-filen: "+e.message);
  }
}
fields.forEach(k=>$(k).addEventListener("input",()=>{setConditional();if(k==="jobNumber")updateEmailSubject();scheduleSave();}));
$("addRow").onclick=()=>materialRow();$("newReport").onclick=newReport;$("emailBtn").onclick=sharePdf;
$("clearBtn").onclick=()=>{if(!confirm("Rensa endast den aktuella rapporten? Tidigare rapporter behålls."))return;fields.forEach(k=>$(k).value="");$("date").value=today();$("taxReduction").value="Ingen";$("materials").innerHTML="";materialRow();setConditional();scheduleSave();};
if(reports.length){load(reports[0]);}else{ $("date").value=today();materialRow();save();}updateEmailSubject();renderHistory();