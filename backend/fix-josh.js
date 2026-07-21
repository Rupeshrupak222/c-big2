require('dotenv').config();
const EMAIL='joshnavireddy@adyapan.com';
const PASSWORD='NaviReddy@2425ABRSPR#';
async function main(){
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const h={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'};
  let found=null, page=1;
  while(page<=20){
    const r=await fetch(url+'/auth/v1/admin/users?page='+page+'&per_page=50',{headers:h});
    const d=await r.json();
    const users=d.users||[];
    if(users.length===0) break;
    const match=users.find(x=>(x.email||'').toLowerCase()===EMAIL.toLowerCase());
    if(match){found=match;break;}
    page++;
  }
  if(found){
    console.log('Found:', found.id);
    const res=await fetch(url+'/auth/v1/admin/users/'+found.id,{method:'PUT',headers:h,body:JSON.stringify({password:PASSWORD,email_confirm:true,app_metadata:{role:'operational_head'}})});
    console.log('Updated:', res.ok);
  } else {
    console.log('Creating new user');
    const res=await fetch(url+'/auth/v1/admin/users',{method:'POST',headers:h,body:JSON.stringify({email:EMAIL,password:PASSWORD,email_confirm:true,user_metadata:{name:'Tamma Joshnavi'},app_metadata:{role:'operational_head'}})});
    const rd=await res.json();
    console.log('Result:', res.ok, rd.id || rd.message || JSON.stringify(rd).slice(0,100));
  }
}
main().catch(e=>console.error(e));
