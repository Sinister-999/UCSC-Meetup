/* Defines a mongoose model for "User" for storing data related to
   users, including username, email, password, etc */

import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema({
  // User Info
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, minlength: 6 },

  // Profile Info
  profileImage: { type: String, default: "" },
  college: { type: String, default: "" },
  gender: { type: String, default: "" },
  bio: { type: String, default: ""},

  // Event Lists (displayed on user profile)
  createdEvents: [{ type: mongoose.Schema.Types.ObjectId, ref: "Pin" }],
  attendingEvents: [{ type: mongoose.Schema.Types.ObjectId, ref: "Pin" }],

  // Push notification token to identify who to send notifications to
  expoPushToken: { type: String, default: "" },
}, { timestamps: true });


//Password hashing
userSchema.pre("save", async function (next) {
    if (!this.isModified("password")) return next();

    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);

    next();
});

//Password Compare
userSchema.methods.comparePassword = async function (userPassword) {
    return await bcrypt.compare(userPassword, this.password)
};

const User = mongoose.model("User", userSchema);

export default User;