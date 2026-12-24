
const express = require("express");
const router = express.Router();
const authenticateToken = require("../middleware/authMiddleware");
router.use(authenticateToken);

const { rateLimit } = require("express-rate-limit");

const {
    scanUrl,
    getScans,
    getScanDetails,
    getScanStats,
    clearScanHistory
} = require("../controllers/scanController");

// Обмеження для сканування.
const scanLimiter = rateLimit({
    windowMs: 0.5 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Забагато сканувань. Спробуйте через 30 секунд."
    }
});

// Обмеження для очищення історії.
const clearHistoryLimiter = rateLimit({
    windowMs: 0.5 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Забагато запитів на очищення історії."
    }
});

// Сканування URL.
router.post("/", scanLimiter, scanUrl);

// Історія сканувань.
router.get("/", getScans);

// Статистика — перед /:id.
router.get("/stats", getScanStats);

// Деталі конкретного сканування.
router.get("/:id", getScanDetails);

// Очищення історії.
router.delete("/", clearHistoryLimiter, clearScanHistory);

module.exports = router;
