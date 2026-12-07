document.addEventListener("DOMContentLoaded",async()=>{
    const form=document.getElementById("profileForm");
    const status=document.getElementById("profileStatus");
    const button=form.querySelector("button");
    const fields={fullName:document.getElementById("profileName"),username:document.getElementById("profileUsername"),email:document.getElementById("profileEmail"),role:document.getElementById("profileRole")};
    function display(user){for(const [key,input] of Object.entries(fields))input.value=user[key]||"";}
    try{
        const user=await getCurrentUser();
        display(user);
        document.getElementById("profileBack").href="/"+dashboardFor(user.role);
        form.hidden=false;status.textContent="";
    }catch(error){status.textContent=error.message;return;}
    form.addEventListener("submit",async event=>{
        event.preventDefault();button.disabled=true;status.textContent="Saving…";
        try{
            const {data}=await UserService.updateProfile({fullName:fields.fullName.value,username:fields.username.value});
            display(data);localStorage.setItem("currentUser",JSON.stringify(data));userPromise=Promise.resolve(data);
            status.textContent="Profile updated successfully.";
        }catch(error){status.textContent=error.message;}
        finally{button.disabled=false;}
    });
});
