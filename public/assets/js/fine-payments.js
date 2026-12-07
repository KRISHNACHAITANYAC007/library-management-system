function receiptButton(id){
    const btn=document.createElement("button");btn.type="button";btn.className="button";btn.textContent="View receipt";
    btn.addEventListener("click",async()=>{
        try{const {data}=await BorrowService.getReceipt(id);renderReceipt(data);}
        catch(error){document.getElementById("paymentStatus").textContent=error.message;}
    });return btn;
}
function renderReceipt(p){
    const panel=document.getElementById("receiptPanel");panel.replaceChildren();
    const heading=document.createElement("h2");heading.textContent="Offline fine payment receipt";panel.append(heading);
    const dl=document.createElement("dl");
    for(const [label,value] of [["Receipt ID",p.receiptId],["Member",p.memberName],["Book",p.bookTitle],["Amount","₹"+p.amount],["Method",p.method==="upi"?"External UPI":"Cash"],["Reference",p.reference||"Not applicable"],["Recorded at",new Date(p.paidAt).toLocaleString("en-IN")],["Recorded by",p.recordedByName]]){
        const dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=label;dd.textContent=value;dl.append(dt,dd);
    }panel.append(dl);
    const note=document.createElement("p");note.textContent="Record of offline payment; not an online transaction confirmation.";panel.append(note);
    const print=document.createElement("button");print.type="button";print.className="button";print.textContent="Print receipt";print.onclick=()=>window.print();
    const close=document.createElement("button");close.type="button";close.className="button";close.textContent="Close receipt";close.onclick=()=>{panel.hidden=true;panel.replaceChildren();};
    panel.append(print,close);panel.hidden=false;panel.scrollIntoView({block:"nearest"});
}
document.addEventListener("DOMContentLoaded",async()=>{
    const table=document.getElementById("staffFineTable");if(!table)return;
    const form=document.getElementById("settlementForm"),method=document.getElementById("paymentMethod"),reference=document.getElementById("paymentReference"),status=document.getElementById("paymentStatus");
    const search=document.getElementById("fineSearch"),filter=document.getElementById("fineFilter"),cancel=document.getElementById("cancelSettlement");
    let records=[],selected=null,busy=false;
    function methodChanged(){const upi=method.value==="upi";reference.required=upi;document.getElementById("referenceField").hidden=!upi;if(!upi)reference.value="";}
    function close(){selected=null;form.hidden=true;form.reset();methodChanged();}
    function render(){
        document.getElementById("staffOutstanding").textContent="₹"+records.filter(r=>!r.payment).reduce((sum,r)=>sum+r.fine,0);
        document.getElementById("staffPaid").textContent="₹"+records.filter(r=>r.payment).reduce((sum,r)=>sum+r.payment.amount,0);
        table.replaceChildren();
        const query=search.value.trim().toLowerCase();
        const rows=records.filter(r=>(filter.value==="all"||(filter.value==="paid")===Boolean(r.payment))&&[r.user?.fullName,r.user?.username,r.book?.title,r.book?.isbn_no].some(v=>String(v||"").toLowerCase().includes(query)));
        for(const r of rows){
            const row=table.insertRow();
            for(const v of [r.user?.fullName||"Unknown member",r.book?.title||"Archived book","₹"+r.fine,r.payment?"Paid":"Unpaid"])row.insertCell().textContent=v;
            const cell=row.insertCell();
            if(r.payment)cell.append(receiptButton(r._id));else{
                const btn=document.createElement("button");btn.type="button";btn.className="button";btn.textContent="Settle fine";btn.disabled=busy;
                btn.onclick=()=>{if(busy)return;close();selected=r;document.getElementById("settlementDetails").textContent=(r.user?.fullName||"Member")+" — "+(r.book?.title||"Book")+" — ₹"+r.fine;form.hidden=false;method.focus();};cell.append(btn);
            }
        }
        if(!rows.length){const row=table.insertRow();const cell=row.insertCell();cell.colSpan=5;cell.textContent="No matching finalized fines";}
    }
    async function refresh(){const {data}=await BorrowService.listFines();records=data||[];render();}
    method.addEventListener("change",methodChanged);search.addEventListener("input",render);filter.addEventListener("change",render);cancel.addEventListener("click",close);
    form.addEventListener("submit",async e=>{
        e.preventDefault();if(busy||!selected||!document.getElementById("paymentConfirmed").checked)return;
        busy=true;const id=selected._id;const body={method:method.value,...(method.value==="upi"?{reference:reference.value}:{})};
        const controls=[...form.querySelectorAll("button,input,select")];controls.forEach(el=>el.disabled=true);render();
        try{const {data}=await BorrowService.settleFine(id,body);close();renderReceipt(data);status.textContent="Fine payment recorded successfully.";}
        catch(error){status.textContent=error.message;}
        finally{busy=false;controls.forEach(el=>el.disabled=false);try{await refresh();}catch{status.textContent+=" Reload to refresh balances.";}}
    });
    try{const user=await getCurrentUser();if(user.role!=="librarian")return;await refresh();status.textContent="Select a finalized fine to record payment.";}catch(error){status.textContent=error.message;}
});
