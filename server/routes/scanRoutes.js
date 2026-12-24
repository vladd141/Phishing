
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

const scanLimiter = rateLimit({
    windowMs: 0.5 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Забагато сканувань. Спробуйте через 30 секунд."
    }
});

const clearHistoryLimiter = rateLimit({
    windowMs: 0.5 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Забагато запитів на очищення історії."
    }
});

router.post("/", scanLimiter, scanUrl);

router.get("/", getScans);

router.get("/stats", getScanStats);

router.get("/:id", getScanDetails);

router.delete("/", clearHistoryLimiter, clearScanHistory);

module.exports = router;
