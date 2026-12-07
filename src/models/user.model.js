import mongoose,{Schema} from "mongoose"
import jwt from "jsonwebtoken"
import bcrypt from "bcrypt"
import { randomUUID } from "node:crypto"

const userSchema = new Schema(
    {
        username: {
            type : String,
            required : true,
            unique: true,
            lowercase: true,
            trim : true,
            index: true
        },
        email:{
            type:String,
            required: true,
            unique:true,
            lowercase:true,
            trim: true
        },
        fullName:{
            type: String,
            required: true,
            trim: true,
            index:true
        },
        password: {
            type: String,
            required : [true,'Password is required']
        },
        role: {
            type: String,
            required: true,
            enum: ["admin", "librarian", "student", "faculty"],
            default: "student"
        },
        circulationVersion: { type: Number, default: 0 },
        isActive: { type: Boolean, default: true },
        accountVersion: { type: Number, default: 0 },
        accountStatusChangedAt: { type: Date, select: false },
        accountStatusChangedBy: { type: Schema.Types.ObjectId, ref: "User", select: false },
        profileUpdatedAt: { type: Date, select: false },
        profileUpdatedBy: { type: Schema.Types.ObjectId, ref: "User", select: false },
        sessionId: { type: String },
        resetTokenHash: { type: String, select: false, index: { unique: true, sparse: true } },
        resetTokenExpiresAt: { type: Date, select: false },
        resetRequestedAt: { type: Date, select: false },
        refreshToken:{
            type: String
        }
    },
    {timestamps: true}
)

// Defense in depth: no user document serialized into an API response exposes credentials.
userSchema.set("toJSON", {
    transform(_doc, ret) {
        delete ret.password;
        delete ret.refreshToken;
        delete ret.sessionId;
        delete ret.resetTokenHash;
        delete ret.resetTokenExpiresAt;
        delete ret.resetRequestedAt;
        delete ret.profileUpdatedAt;
        delete ret.profileUpdatedBy;
        delete ret.accountVersion;
        delete ret.accountStatusChangedAt;
        delete ret.accountStatusChangedBy;
        return ret;
    }
});

userSchema.pre("save", async function () {
    if(!this.isModified("password")) return ;

    this.password = await bcrypt.hash(this.password,10)
    
})

userSchema.methods.isPasswordCorrect = async function(password) {
    return await bcrypt.compare(password,this.password)
}



userSchema.methods.generateAccessToken = function(){
    return jwt.sign(
        {
            _id: this._id,
            email: this.email,
            username: this.username,
            role: this.role,
            sid: this.sessionId
        },
        process.env.ACCESS_TOKEN_SECRET,
        {
            expiresIn: process.env.ACCESS_TOKEN_EXPIRY
        }
    )
}


userSchema.methods.generateRefreshToken = function(){
    return jwt.sign(
        {
            _id: this._id,
            sid: this.sessionId,
            jti: randomUUID()
        },
        process.env.REFRESH_TOKEN_SECRET,
        {
            expiresIn: process.env.REFRESH_TOKEN_EXPIRY
        }

    )
}




userSchema.index({fullName:1,_id:1});
userSchema.index({role:1,fullName:1,_id:1});
userSchema.index({createdAt:-1,_id:-1});
export const User = mongoose.model("User", userSchema)