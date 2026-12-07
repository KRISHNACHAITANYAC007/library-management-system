

const API_URL = `/api`;


let refreshInFlight;
let redirecting = false;
let loggingOut = false;
function redirectToLogin() {
    if (redirecting) return;
    redirecting = true;
    localStorage.removeItem("currentUser");
    location.replace("/login.html");
}
async function apiFetch(endpoint, options = {}, retry = true) {
    const url = `${API_URL}${endpoint}`;

    const config = {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers
        },
        credentials: "include"
    };

    if (config.body && typeof config.body === "object" && !(config.body instanceof FormData)) {
        config.body = JSON.stringify(config.body);
    }

    const response = await fetch(url, config);

    const authEndpoint = ["/users/login", "/users/register", "/users/refresh-token", "/users/logout"].includes(endpoint);
    if (response.status === 401 && retry && !authEndpoint && !loggingOut && !redirecting) {
        if (!refreshInFlight) refreshInFlight = apiFetch("/users/refresh-token", { method: "POST" }, false).finally(() => { refreshInFlight = null; });
        try { await refreshInFlight; } catch {
            redirectToLogin();
            throw new Error("Session expired. Please sign in.");
        }
        return apiFetch(endpoint, options, false);
    }
    const text = await response.text();

    let data;
    try {
        data = JSON.parse(text);
    } catch {
        throw new Error("Unexpected server response. Please retry.");
    }

    if (!response.ok) {
        if (response.status === 401 && !authEndpoint && !loggingOut) redirectToLogin();
        const error = new Error(data.message || "API request failed");
        error.status = response.status;
        throw error;
    }

    return data;
}



function queryString(params){return new URLSearchParams(Object.entries(params).filter(([,v])=>v!==undefined&&v!==""&&v!=="all")).toString();}
const UserService = {
    search:params=>apiFetch("/users/search?"+queryString(params)),
    register: async (userData) => {
        return await apiFetch("/users/register", {
            method: "POST",
            body: userData
        });
    },

    login: async (credentials) => {
        return await apiFetch("/users/login", {
            method: "POST",
            body: credentials
        });
    },

    logout: async () => {
        return await apiFetch("/users/logout", {
            method: "POST"
        });
    },

    changePassword: async (passwords) => {
        return await apiFetch("/users/change-password", {
            method: "PATCH",
            body: passwords
        });
    },

    updateProfile: async (data) => apiFetch("/users/me", {method:"PATCH",body:data}),
    updateUser: async (id,data) => apiFetch("/users/update/"+encodeURIComponent(id), {method:"PATCH",body:data}),
    changeStatus: async (id,isActive) => apiFetch("/users/status/"+encodeURIComponent(id),{method:"PATCH",body:{isActive}}),
    loadAllUsers : async() => {
        return await apiFetch("/users/all-users")
    }
};



const BookService = {
    search:params=>apiFetch("/books/search?"+queryString(params)),
    detail:id=>apiFetch("/books/detail/"+encodeURIComponent(id)),
    getAllBooks: async () => {
        return await apiFetch("/books/get-all-books");
    },
    
    addBook: async (bookData) => {
        return await apiFetch("/books/add-book", {
            method: "POST",
            body: bookData
        });
    },

    updateBook: async (bookId, updates) => {
        return await apiFetch(`/books/update-book/${bookId}`, {
            method: "PATCH",
            body: updates
        });
    },

    removeBook: async (isbn) => {
        return await apiFetch(`/books/remove-book/${encodeURIComponent(isbn)}`, {
            method: "DELETE"
        });
    },

    getUserBooks: async () => {
        return await apiFetch("/books/user-books");
    },

    getOverdueBooks: async () => {
        return await apiFetch("/books/overdue-books");
    },

    getDueSoonBooks: async () => {
        return await apiFetch("/books/due-soon-books");
    }
};



const BorrowService = {
    listFines:()=>apiFetch("/borrow/fines"),
    settleFine:(id,data)=>apiFetch("/borrow/fines/"+encodeURIComponent(id)+"/settle",{method:"POST",body:data}),
    getReceipt:id=>apiFetch("/borrow/fines/"+encodeURIComponent(id)+"/receipt"),
    counterMembers:()=>apiFetch("/borrow/counter/members"),
    counterIssue:(memberId,bookId)=>apiFetch("/borrow/counter/issue",{method:"POST",body:{memberId,bookId}}),
    counterReturn:(memberId,recordId)=>apiFetch("/borrow/counter/return/"+encodeURIComponent(recordId),{method:"PATCH",body:{memberId}}),
    getMyRecords: async () => {
        return await apiFetch("/borrow/my-records");
    },

    getMyIssued: async () => {
        return await apiFetch("/borrow/my-issued");
    },

    getAllBorrowRecords: async() =>{
        return await apiFetch("/borrow/all-records");
    },

    getMyOverdue: async () => {
        return await apiFetch("/borrow/my-overdue");
    },

    getMyDueSoon: async () => {
        return await apiFetch("/borrow/my-due-soon");
    },

   
    getAllIssuedRecords: async () => {
        return await apiFetch("/borrow/issued-records");
    },

    getAllOverdue: async () => {
        return await apiFetch("/borrow/overdue");
    },

    getAllDueSoon: async () => {
        return await apiFetch("/borrow/due-soon");
    }
};



const RequestService = {
    search:params=>apiFetch("/request/search?"+queryString(params)),
    createRequest: async (requestData) => {
        return await apiFetch("/request/create", {
            method: "POST",
            body: requestData
        });
    },

    getMyRequests: async () => {
        return await apiFetch("/request/my");
    },

    cancelRequest: async (reqId) => {
        return await apiFetch(`/request/cancel/${reqId}`, {
            method: "DELETE"
        });
    },

    getAllRequests: async () => {
        return await apiFetch("/request/all");
    },

    handleRequest: async (handleData) => {
        
        return await apiFetch("/request/handle", {
            method: "PATCH",
            body: handleData
        });
    }
};

const NotificationService = {
    loadNotifications: async() =>{
        return await apiFetch("/notification/loadNotifications")
    }
}


function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function currentUser() {
    try { return JSON.parse(localStorage.getItem("currentUser")); } catch { return null; }
}

function dashboardFor(role) {
    return role === "admin" ? "admin_dashboard.html" : role === "librarian" ? "librarian_dashboard.html" : "student_faculty_dashboard.html";
}

const pageRoles = {
    "profile.html": ["student","faculty","librarian","admin"],
    "admin_dashboard.html": ["admin"], "add_user.html": ["admin"], "manage_users.html": ["admin"],
    "counter_circulation.html": ["librarian"],
    "fine_payments.html": ["librarian"],
    "librarian_dashboard.html": ["librarian"], "add_book.html": ["librarian"], "update_books.html": ["librarian"],
    "remove_book.html": ["librarian"], "manage_book.html": ["librarian"], "issue_requests.html": ["librarian"],
    "return_requests.html": ["librarian"], "manage_requests.html": ["librarian"], "all_overdueBooks.html": ["librarian"],
    "verify_transactions.html": ["librarian"], "reports.html": ["admin", "librarian"],
    "borrow_records.html": ["admin", "librarian"],
    "student_faculty_dashboard.html": ["student", "faculty"], "getIssued_books.html": ["student", "faculty"],
    "getDueSoonBooks.html": ["student", "faculty"], "overdueBooks.html": ["student", "faculty"],
    "stu_fine.html": ["student", "faculty"], "my_requests.html": ["student", "faculty"],
    "book_search.html": ["student", "faculty", "admin", "librarian"], "my_notifications.html": ["student", "faculty", "admin", "librarian"]
};
let userPromise;
function getCurrentUser() {
    if (!userPromise) userPromise = apiFetch("/users/me").then(({data}) => {
        if (!loggingOut && !redirecting) localStorage.setItem("currentUser", JSON.stringify(data));
        return data;
    });
    return userPromise;
}

function showPageError(message) {
    let status = document.getElementById("pageError");
    if (!status) {
        status = document.createElement("p");
        status.id = "pageError";
        status.setAttribute("role", "alert");
        (document.querySelector("main") || document.body).prepend(status);
    }
    status.textContent = message;
}

async function handleLogout(e) {
    if (e) e.preventDefault();
    if (loggingOut || redirecting) return;
    loggingOut = true;
    try {
        if (refreshInFlight) await refreshInFlight.catch(() => {});
        try { await UserService.logout(); }
        catch (error) {
            if (error.status !== 401) throw error;
            // An expired access token must not leave a usable refresh session behind.
            await apiFetch("/users/refresh-token", { method: "POST" }, false);
            await UserService.logout();
        }
    } catch (error) {
        if (error.status !== 401) {
            loggingOut = false;
            showPageError("Logout failed. Please retry.");
            return;
        }
    }
    redirectToLogin();
}

document.addEventListener("DOMContentLoaded", async () => {
    document.querySelectorAll(".logout a, #logout-btn").forEach(btn => btn.addEventListener("click", handleLogout));
    const roles = pageRoles[location.pathname.split("/").pop()];
    if (!roles) return;
    try {
        const user = await getCurrentUser();
        if (!roles.includes(user.role)) { location.replace("/" + dashboardFor(user.role)); return; }
        const nav=document.querySelector("nav.navbar");
        const dashboard=dashboardFor(user.role);
        if(nav && !location.pathname.endsWith("/"+dashboard)){
            const link=document.createElement("a");link.className="dashboard-back";link.href="/"+dashboard;link.textContent="Dashboard";nav.insertBefore(link,nav.querySelector(".logout"));
        }
        const details = document.querySelector(".user_details");
        if (details) {
            const spans = details.querySelectorAll(":scope > span");
            if (spans.length >= 1) {
                for (const [span, value] of [[spans[0], user.fullName || user.username], [spans[1], String(user._id).slice(-6).toUpperCase()]]) {
                    if (!span) continue;
                    const label = span.querySelector("strong")?.textContent || "";
                    const existing = span.querySelector("span[id]");
                    if (existing) { existing.textContent = value; continue; }
                    span.replaceChildren();
                    const strong = document.createElement("strong");
                    strong.textContent = label;
                    span.append(strong, " " + value);
                }
            }
        }
    } catch (error) { showPageError(error.message); }
});
window.addEventListener("pageshow", event => { if (event.persisted && pageRoles[location.pathname.split("/").pop()]) location.reload(); });
