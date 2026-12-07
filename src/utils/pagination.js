import { ApiError } from "./ApiError.js";
export function parsePage(query,filters,sorts,defaultSort){
    const allowed=new Set(["q","page","limit","sort",...Object.keys(filters)]);
    for(const [key,value] of Object.entries(query)){
        if(!allowed.has(key)||typeof value!=="string")throw new ApiError(400,"Invalid query parameter");
    }
    function number(key,fallback,max){
        const value=query[key];if(value===undefined)return fallback;
        if(!/^[1-9][0-9]{0,5}$/.test(value)||Number(value)>max)throw new ApiError(400,"Invalid "+key);
        return Number(value);
    }
    const page=number("page",1,1000),limit=number("limit",12,50);
    const q=(query.q||"").trim();
    if(q.length>100||/[\x00-\x1f\x7f]/.test(q))throw new ApiError(400,"Invalid search text");
    const selected=query.sort||defaultSort;
    if(!Object.hasOwn(sorts,selected))throw new ApiError(400,"Invalid sort");
    for(const [key,values] of Object.entries(filters))if(query[key]!==undefined&&!values.includes(query[key]))throw new ApiError(400,"Invalid "+key);
    const literal=q.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
    return {page,limit,skip:(page-1)*limit,q,regex:new RegExp(literal,"i"),sort:sorts[selected]};
}
export function pageResponse(data,total,p){
    return {statusCode:200,success:true,message:"Results loaded",data,pagination:{page:p.page,limit:p.limit,total,totalPages:Math.ceil(total/p.limit)}};
}
export async function findPage(Model,filter,p,projection){
    const [data,total]=await Promise.all([
        Model.find(filter,projection).sort(p.sort).skip(p.skip).limit(p.limit).maxTimeMS(3000),
        Model.countDocuments(filter).maxTimeMS(3000)
    ]);
    return pageResponse(data,total,p);
}
