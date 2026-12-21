
const express = require("express");
const { rateLimit } = require("express-rate-limit");

const router = express.Router();

const authenticateToken = require("../middleware/authMiddleware");

const {
    register,
    login,
    logout,
    getCurrentUser
} = require("../controllers/authController");

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Забагато спроб. Спробуйте пізніше."
    }
});

router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.post("/logout", logout);
router.get("/me", authenticateToken, getCurrentUser);

module.exports = router;
