import { ApiError } from "../utils/ApiError.js";

export function apiNotFound(req, res, next) {
    next(new ApiError(404, "API endpoint not found"));
}

export function errorHandler(error, req, res, next) {
    if (res.headersSent) return next(error);
    let status = 500;
    let message = "Internal server error";
    if (error instanceof ApiError && Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode < 500) {
        status = error.statusCode;
        message = error.message;
    } else if (error.code === 11000) {
        status = 409;
        message = "Record already exists";
    } else if (error.name === "ValidationError" || error.name === "CastError" || error.type === "entity.parse.failed") {
        status = 400;
        message = "Invalid request data";
    } else if (error.type === "entity.too.large") {
        status = 413;
        message = "Request body too large";
    } else if (error instanceof URIError) {
        status = 400;
        message = "Invalid request URL";
    }
    if (status === 500) console.error("Request failed:", error.name || "Error");
    return res.status(status).json({ statusCode: status, success: false, data: null, message, errors: [] });
}
