require("dotenv").config();

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const authRoutes = require("./routes/auth");
const contentRoutes = require("./routes/content");
const userRoutes = require("./routes/users");

const app = express();
const frontendOrigin = process.env.FRONTEND_ORIGIN || "http://localhost:5173";

app.use(cors({ origin: frontendOrigin }));
app.use(express.json());

app.get("/health", (req, res) => {
	res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/content", contentRoutes);
app.use("/api/users", userRoutes);

const port = process.env.PORT || 3001;
const mongoUrl = process.env.MONGO_URL;

if (!mongoUrl) {
	console.error("MONGO_URL is not set");
	process.exit(1);
}

mongoose
	.connect(mongoUrl)
	.then(() => {
		app.listen(port, () => {
			console.log(`CMS backend running on port ${port}`);
		});
	})
	.catch((error) => {
		console.error("MongoDB connection failed", error);
		process.exit(1);
	});
