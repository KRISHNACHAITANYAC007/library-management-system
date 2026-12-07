document.addEventListener("DOMContentLoaded",async()=>{
    const member=document.getElementById("counterMember"),book=document.getElementById("counterBook"),loan=document.getElementById("counterLoan");
    const status=document.getElementById("counterStatus"),issue=document.getElementById("counterIssue"),ret=document.getElementById("counterReturn");
    const memberSearch=document.getElementById("memberSearch"),bookSearch=document.getElementById("bookSearch");
    let members=[],books=[],loans=[],ready=false,busy=false;
    const label=(date)=>new Date(date).toLocaleDateString("en-IN");
    function options(select,items,placeholder){
        const previous=select.value;
        select.replaceChildren(new Option(placeholder,""));
        for(const [id,name] of items)select.add(new Option(name,id));
        if(items.some(([id])=>id===previous))select.value=previous;
    }
    function buttons(){
        member.disabled=!ready||busy;book.disabled=!ready||busy||!member.value;loan.disabled=!ready||busy||!member.value;
        memberSearch.disabled=!ready||busy;bookSearch.disabled=!ready||busy;
        issue.querySelector("button").disabled=!ready||busy||!member.value||!book.value;
        ret.querySelector("button").disabled=!ready||busy||!member.value||!loan.value;
    }
    function render(){
        const mq=memberSearch.value.trim().toLowerCase(),bq=bookSearch.value.trim().toLowerCase();
        options(member,members.filter(m=>[m.fullName,m.username].some(s=>String(s||"").toLowerCase().includes(mq))).map(m=>[m._id,m.fullName+" ("+m.username+") · "+m.role]),"Choose member");
        options(book,books.filter(b=>b.availableCopies>0&&[b.title,b.isbn_no].some(s=>String(s||"").toLowerCase().includes(bq))).map(b=>[b._id,b.title+" · "+b.isbn_no+" ("+b.availableCopies+" available)"]),"Choose book");
        options(loan,loans.filter(r=>r.user?._id===member.value).map(r=>[r._id,(r.book?.title||"Book")+" · due "+label(r.dueDate)+" · current fine ₹"+r.fine]),"Choose loan");
        buttons();
    }
    async function refresh(){
        const [m,b,l]=await Promise.all([BorrowService.counterMembers(),BookService.getAllBooks(),BorrowService.getAllIssuedRecords()]);
        members=m.data||[];books=b.data||[];loans=l.data||[];ready=true;render();
    }
    async function submit(e,isReturn){
        e.preventDefault();if(busy||!ready||!member.value||!(isReturn?loan.value:book.value))return;
        const memberId=member.value,id=isReturn?loan.value:book.value;
        if(!confirm(isReturn?"Record this physical return?":"Issue this book to the selected member?"))return;
        busy=true;buttons();status.textContent="Saving…";
        let message;
        try{
            const result=isReturn?await BorrowService.counterReturn(memberId,id):await BorrowService.counterIssue(memberId,id);
            const {record,resolvedRequestId}=result.data;
            message=result.message+". "+(isReturn?"Final fine ₹"+record.fine:"Due "+label(record.dueDate))+(resolvedRequestId?". Pending request approved.":".");
            book.value="";loan.value="";
        }catch(error){message=error.message;}
        try{await refresh();}catch(error){ready=false;message+=" Refresh failed; reload before another transaction.";}
        finally{busy=false;buttons();status.textContent=message;}
    }
    member.addEventListener("change",()=>{loan.value="";render();});
    book.addEventListener("change",buttons);loan.addEventListener("change",buttons);
    memberSearch.addEventListener("input",render);bookSearch.addEventListener("input",render);
    issue.addEventListener("submit",e=>submit(e,false));ret.addEventListener("submit",e=>submit(e,true));
    buttons();
    try{const user=await getCurrentUser();if(user.role!=="librarian")return;await refresh();status.textContent="Select a member to begin.";}
    catch(error){status.textContent=error.message;}
});
