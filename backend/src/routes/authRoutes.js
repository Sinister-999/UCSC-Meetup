/* Defines the authentication-related API routes for backend,
   including user registration (POST /register), user login 
   (POST /login), and fetching logged-in user's info (GET /me).
   It uses JWT tokens so the user can stay logged in even if
   app is closed. */

import User from "../models/User.js";
import express from "express"; // creates modular router for endpoints
import jwt from "jsonwebtoken"; // used to create and verify login tokens
import { OAuth2Client } from "google-auth-library";
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const router = express.Router();

// Create signed JWT token that stores userId (expires in 15 days)
const generateToken = (userId) => {
    return jwt.sign({userId}, process.env.JWT_SECRET, { expiresIn: "15d" });
};

// Route 1 - POST /google-login - register or login using google oauth
router.post("/google-login", async (req, res) => {
  try {
    const { idToken } = req.body;
    if (!idToken) return res.status(400).json({ message: "ID token is required" });

    const ticket = await client.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
  
    //google returns email, name, and apparently google's profile picture
    const { email, name, picture } = payload;

    // check if email is already used, if not then creates a new user
    let user = await User.findOne({ email });
    if (!user) {
      const fallbackName = name || email.split("@")[0];
      user = new User({ email, username: fallbackName, profileImage: picture });
      await user.save();
    }

    const token = generateToken(user._id);

    res.json({
      token,
      user: {
        _id: user._id,
        email: user.email,
        username: user.username,
        profileImage: user.profileImage,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Google Error" });
  }
});

// Route 2 - POST /register - creates new user accounts
// Extact user input
router.post("/register", async (req, res) => {
    try{
        const { email, username, password, profileImage } = req.body;

        // Validate field
        if (!username || !email || !password) {
        return res.status(400).json({ message: "All fields are required" });
        }

        if (!email.endsWith("@ucsc.edu")) {
          return res.status(400).json({ message: "Only UCSC emails allowed" });
        }
        
        if (password.length < 6) {
        return res.status(400).json({ message: "Password should be at least 6 characters long" });
        }

        if (username.length < 3) {
        return res.status(400).json({ message: "Name should be at least 3 characters long" });
        }

        // Check if email or username already exists
        const existingEmail = await User.findOne({ email });
        if (existingEmail) {
        return res.status(400).json({ message: "Email already exists" });
        }

        const existingUsername = await User.findOne({ username });
        if (existingUsername) {
        return res.status(400).json({ message: "Username already exists" });
        }

        // Create new user
        const user = new User({
        email,
        username,
        password,
        profileImage: profileImage || "",
        });

        await user.save();
        
        // Generate token
        const token = generateToken(user._id);

        res.status(201).json({
        token,
        user: {
            _id: user._id,
            username: user.username,
            email: user.email,
            profileImage: user.profileImage,
            createdAt: user.createdAt,
        },
        });


    } catch (error){
        console.log("Error in register route", error);
        res.status(500).json({ message: "Internal server error" });
    }
});


// Route 3 - POST /login - verifies user credentials
router.post("/login", async (req, res) => {
  try {
    // console.log("req.body:", req.body); // Debug line
    // Extract email and password
    const { email, password } = req.body;

    // Check if email and password exist
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password required" });
    }
    // Check if email exists in database
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: "Invalid email" });

    // Check if password matches email
    const isMatch = await user.comparePassword(password);
    if (!isMatch) return res.status(400).json({ message: "Invalid password" });

    const token = generateToken(user._id);

  // Generate token and return user info
  res.json({
    message: "Login successful",
    token,
    user: {
      _id: user._id,
      username: user.username,
      email: user.email,
      profileImage: user.profileImage,
      college: user.college,
      gender: user.gender,
    },
});


  } catch (error) {
        console.log("Error in login", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// calls during any api calls that deals with information to make sure the user is still logged in/not expired
const authMiddleware = async (req, res, next) => {
  try {
    // Get authorization header
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ message: "Missing token" });

    // Extract and verify token
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Look up user
    const user = await User.findById(decoded.userId).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });

    req.user = user;
    next();
  } catch (error) {
    console.error("Auth error:", error);
    res.status(401).json({ message: "Invalid or expired token" });
  }
};

// Route 4 - GET /me - get logged-in user's info
router.get("/me", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate("createdEvents")
      .populate("attendingEvents");
    
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({ user });
  } catch (err) {
    console.error("Error in GET /me:", err);
    res.status(500).json({ error: err.message });
  }
});


// Route 5 - PATCH /me - updates logged-in user's profile
router.patch("/me", async (req, res) => {
  try {
    // Get the authorization header
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ message: "Missing token" });

    // Extract and verify token
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const { name, bio, college, gender, profileImage } = req.body;

    // Update user
    const updatedUser = await User.findByIdAndUpdate(
      decoded.userId,
      { 
        username: name,   // or keep username separate if preferred
        bio,
        college,
        gender,
        profileImage
      },
      { new: true }
    ).select("-password");

    if (!updatedUser) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({ user: updatedUser });
  } catch (error) {
    console.error("Error in PATCH /me:", error);
    res.status(500).json({ message: "Failed to update profile" });
  }
});
export default router;

