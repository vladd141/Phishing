require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const { testGeminiConnection } = require("./services/geminiService");
const cookieParser = require("cookie-parser");
const authRoutes = require("./routes/authRoutes");

const scanRoutes = require("./routes/scanRoutes");
const pool = require("./config/db");

const app = express();
const PORT = process.env.PORT || 3000;

const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";


app.use(helmet());

app.use(cors({
    origin: CLIENT_URL,
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
    credentials: true
}));

const apiLimiter = rateLimit({
    windowMs: 5 * 60 * 1000,
    limit: 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Забагато запитів. Спробуйте пізніше."
    }
});

app.use("/api", apiLimiter);

app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/scans", scanRoutes);


app.get("/api/health", (req, res) => {
    res.json({
        message: "Phishing Detector API is running!"
    });
});
app.get("/api/gemini-test", async (req, res) => {
    try {
        const result = await testGeminiConnection();

        res.json(result);

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

if (process.env.NODE_ENV !== "production") {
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
            console.error("Database test error:", error.message);

            res.status(500).json({
                message: "Database connection failed"
            });
        }
    });
}

app.use((req, res) => {
    res.status(404).json({
        message: "Маршрут не знайдено"
    });
});

app.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    if (error.type === "entity.too.large") {
        return res.status(413).json({
            message: "Розмір запиту перевищує дозволений ліміт"
        });
    }

    if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
        return res.status(400).json({
            message: "Некоректний формат JSON"
        });
    }

    console.error("API error:", error.message);

    res.status(500).json({
        message: "Внутрішня помилка сервера"
    });
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
