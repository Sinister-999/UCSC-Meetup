/* 'Startup script' for backend. Loads environment variables,
    connects to MongoDB, Initializes Express server, Adds middleware,
    registers routes, and starts listening for incoming requests */

// Import environment setup
import express from "express";
import "dotenv/config";
import dotenv from 'dotenv';
import cors from "cors";
dotenv.config();

// Import routes from routes folder
import authRoutes from "./routes/authRoutes.js";
import pinRoutes from "./routes/pinRoute.js";
import userRoutes from "./routes/userRoutes.js";
import notificationsRoutes from './routes/notifications.js';

// Connect to MongoDB
import { connectDB } from "./lib/db.js";
connectDB();

// Create Express app and define PORT
const app = express();
const PORT = process.env.PORT || 5001;

// Request logging middleware, logs requests to terminal
app.use((req, res, next) => {
  console.log("Incoming request:", req.method, req.url);
  next();
});

// Allows Express to understand JSON request bodies
app.use(cors());
app.use(express.json());

// Register routes
app.use("/api/auth", authRoutes);
app.use("/api/pins", pinRoutes);
app.use("/api/users", userRoutes);
app.use('/api/notifications', notificationsRoutes);

// Start server
app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is running on ${PORT}`)
});