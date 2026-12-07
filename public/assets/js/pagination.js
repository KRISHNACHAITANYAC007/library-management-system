// Shared bounded page navigation. Ignore stale responses after a search/filter change.
function paginatedView({fetchPage,params,render,empty,inputs=[],form,reset,suggestions}){
    const info=document.getElementById("pageInfo"),prev=document.getElementById("pagePrevious"),next=document.getElementById("pageNext"),sort=document.getElementById("pageSort"),limit=document.getElementById("pageLimit");
    let page=1,totalPages=0,revision=0,timer;
    function buttons(loading){prev.disabled=loading||page<=1;next.disabled=loading||page>=totalPages||page>=1000;}
    async function load({first=false}={}){
        clearTimeout(timer);
        if(first)page=1;
        const version=++revision;buttons(true);info.textContent="Loading…";document.getElementById("pager").setAttribute("aria-busy","true");
        try{
            const {data,pagination}=await fetchPage({...params(),sort:sort.value,limit:limit.value,page});
            if(version!==revision)return;
            totalPages=pagination.totalPages;
            if(page>Math.max(1,totalPages)){page=Math.max(1,totalPages);return load();}
            render(data);suggestions?.(data);
            info.textContent=pagination.total===0?"No results":("Page "+page+" of "+totalPages+" · "+pagination.total+" results");
            buttons(false);document.getElementById("pager").setAttribute("aria-busy","false");
        }catch(error){if(version!==revision)return;render([]);empty?.(error.message);info.textContent="Unable to load results: "+error.message;totalPages=0;buttons(false);document.getElementById("pager").setAttribute("aria-busy","false");}
    }
    function change(e){
        if(e?.type==="submit")e.preventDefault();
        clearTimeout(timer);
        if(e?.type==="input"){
            ++revision;page=1;buttons(true);info.textContent="Searching…";timer=setTimeout(()=>load({first:true}),180);
        }else load({first:true});
    }
    for(const el of inputs){el.addEventListener(el.matches("input")?"input":"change",change);}
    sort.addEventListener("change",change);limit.addEventListener("change",change);
    prev.addEventListener("click",()=>{if(page>1){page--;load();}});
    next.addEventListener("click",()=>{if(page<totalPages&&page<1000){page++;load();}});
    form?.addEventListener("submit",change);
    reset?.addEventListener("click",()=>{for(const el of inputs)el.value=el.matches("select")?"all":"";sort.selectedIndex=0;limit.selectedIndex=0;load({first:true});});
    return {load,change};
}
