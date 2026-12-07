import { asyncHandler } from "../utils/asyncHandler.js"
import { ApiResponse } from "../utils/ApiResponse.js"
import { ApiError } from "../utils/ApiError.js"
import mongoose from "mongoose";
import { Notification } from "../models/notification.model.js"




const loadNotifications = asyncHandler(async (req, res) => {

    const userId = req.user._id

    const notifications = await Notification.find({
        user: userId
    }).sort({ createdAt: -1 })

    return res.status(200).json(
        new ApiResponse(
            200,
            notifications,
            "Notifications loaded successfully"
        )
    )
})

const markAsRead = asyncHandler(async (req, res) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) throw new ApiError(400, "Invalid notification id");
    const notification = await Notification.findOneAndUpdate(
        { _id: req.params.id, user: req.user._id }, { $set: { read: true } }, { new: true }
    );
    if (!notification) throw new ApiError(404, "Notification not found");
    res.json(new ApiResponse(200, notification, "Notification marked as read"));
});

export { loadNotifications, markAsRead }