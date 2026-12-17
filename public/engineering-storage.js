export async function openEngineeringStorage({area,request,defaults}){
 const key='prisma-engineering-v1-'+area;
 const initial=request?await request({area,operation:'read'}):{
  document:JSON.parse(localStorage.getItem(key)||'{}'),revision:0
 };
 let revision=initial.revision,document={...defaults,...initial.document},pending=Promise.resolve();
 return {
  get document(){return document;},
  save(patch){
   const saved=pending.then(async()=>{
    const next={...document,...patch};
    if(request){
     const result=await request({area,operation:'save',revision,document:next});
     revision=result.revision;
     document={...defaults,...result.document};
    }else{
     localStorage.setItem(key,JSON.stringify(next));
     document=next;
    }
   });
   pending=saved.catch(()=>{});
   return saved;
  }
 };
}
