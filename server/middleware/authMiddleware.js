
const jwt = require("jsonwebtoken");

function authenticateToken(req, res, next) {
    const token = req.cookies?.token;

    if (!token) {
        return res.status(401).json({
            message: "Необхідно авторизуватися"
        });
    }

    try {
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        req.user = decoded;

        next();

    } catch (error) {
        return res.status(401).json({
            message: "Сесія недійсна або завершилася. Увійдіть повторно."
        });
    }
}

module.exports = authenticateToken;
