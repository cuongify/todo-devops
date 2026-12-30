import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    resetToken:{type:String,required:false},
    resetTokenExpires:{type:Date,required:false},
})


// Không bao giờ trả hash mật khẩu / reset token ra API
userSchema.set("toJSON", {
    transform: (doc, ret) => {
        delete ret.password;
        delete ret.resetToken;
        delete ret.resetTokenExpires;
        return ret;
    }
});

const userModel = mongoose.model("User", userSchema);
export default userModel;