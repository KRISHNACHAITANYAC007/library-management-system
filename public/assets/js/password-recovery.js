(() => {
    const forgot = document.getElementById("forgot-form");
    const reset = document.getElementById("reset-form");
    const form = forgot || reset;
    const status = document.getElementById("recovery-status");
    const button = form.querySelector("button");
    const token = reset ? new URLSearchParams(location.hash.slice(1)).get("token") : null;
    if (reset) {
        history.replaceState(null, "", location.pathname);
        if (!token || !/^[a-f0-9]{64}$/.test(token)) {
            status.textContent = "Reset link is invalid or expired. Request a new link.";
            form.hidden = true;
            return;
        }
    }
    form.addEventListener("submit", async event => {
        event.preventDefault();
        const newPassword = reset ? document.getElementById("newPassword").value : null;
        if (reset && newPassword !== document.getElementById("confirmPassword").value) {
            status.textContent = "Passwords must match."; return;
        }
        if (reset && new TextEncoder().encode(newPassword).length > 72) {
            status.textContent = "Password must be at most 72 UTF-8 bytes."; return;
        }
        button.disabled = true;
        status.textContent = "Please wait…";
        try {
            const response = await fetch("/api/users/" + (forgot ? "forgot-password" : "reset-password"), {
                method:"POST", headers:{"Content-Type":"application/json"}, credentials:"same-origin",
                body:JSON.stringify(forgot ? {email:document.getElementById("email").value} : {token,newPassword})
            });
            const data = await response.json();
            status.textContent = data.message || "Unable to complete request.";
            if (response.ok && reset) {
                localStorage.removeItem("currentUser"); form.reset(); form.hidden = true;
            }
        } catch { status.textContent = "Unable to connect. Please try again."; }
        finally { button.disabled = false; }
    });
})();
