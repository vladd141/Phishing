
const express = require("express");
const cors = require("cors");
require("dotenv").config();
const scanRoutes = require("./routes/scanRoutes");

const pool = require("./config/db");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
    origin: "http://localhost:5173"
}));

app.use(express.json());

app.use("/api/scans", scanRoutes);

app.get("/api/health", (req, res) => {
    res.json({
        message: "Phishing Detector API is running!"
    });
});

// Перевірка PostgreSQL
app.get("/api/db-test", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT NOW() AS current_time"
        );

        res.json({
            message: "Database connection successful!",
            time: result.rows[0].current_time
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Database connection failed"
        });
    }
});

// Запуск сервера
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
