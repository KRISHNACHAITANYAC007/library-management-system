import { ApiError } from "./ApiError.js";

export function objectBody(body) {
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new ApiError(400, "A request object is required");
    return body;
}

export function textField(value, field, max) {
    if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
        throw new ApiError(400, field + " must be a nonempty string of at most " + max + " characters");
    }
    return value.trim();
}

export function integerField(value, field, min, max = Number.MAX_SAFE_INTEGER) {
    const number = typeof value === "string" && /^\d+$/.test(value.trim()) ? Number(value.trim()) : value;
    if (!Number.isSafeInteger(number) || number < min || number > max) {
        throw new ApiError(400, field + " must be a whole number between " + min + " and " + max);
    }
    return number;
}

const branches = new Set(["CSE", "CE", "IT", "ME", "EE", "ECE", "Other"]);
const catalogFields = new Set(["title", "author", "isbn_no", "edition", "branch", "publish_year", "totalCopies", "coverImage"]);
export function validateBook(body, partial = false) {
    objectBody(body);
    if (Object.keys(body).some(key => !catalogFields.has(key))) throw new ApiError(400, "Unsupported book field");
    const data = {};
    for (const [field, max] of [["title", 300], ["author", 200], ["isbn_no", 100]]) {
        if (!partial || Object.hasOwn(body, field)) data[field] = textField(body[field], field, max);
    }
    if (!partial || Object.hasOwn(body, "branch")) {
        if (!branches.has(body.branch)) throw new ApiError(400, "Invalid branch");
        data.branch = body.branch;
    }
    if (!partial || Object.hasOwn(body, "publish_year")) data.publish_year = integerField(body.publish_year, "Publication year", 1, new Date().getUTCFullYear() + 1);
    if (!partial || Object.hasOwn(body, "totalCopies")) data.totalCopies = integerField(body.totalCopies, "Copies", 0);
    if (Object.hasOwn(body, "edition")) data.edition = integerField(body.edition, "Edition", 1);
    if (Object.hasOwn(body, "coverImage")) {
        if (typeof body.coverImage !== "string" || body.coverImage.length > 2048) throw new ApiError(400, "Invalid cover image");
        data.coverImage = body.coverImage.trim();
    }
    if (partial && !Object.keys(data).length) throw new ApiError(400, "No book fields supplied");
    return data;
}
