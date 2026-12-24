
const pool = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const COOKIE_NAME = "token";
const TOKEN_EXPIRES_IN = "7d";
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

const COMMON_PASSWORDS = new Set([
    "12345678",
    "password",
    "password123",
    "qwerty123",
    "123456789",
    "admin123",
    "11111111",
    "qwerty",
    "iloveyou",
    "00000000"
]);

function getCookieOptions() {
    return {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/"
    };
}

function createToken(user) {
    return jwt.sign(
        {
            userId: user.id,
            role: user.role
        },
        process.env.JWT_SECRET,
        {
            expiresIn: TOKEN_EXPIRES_IN
        }
    );
}

function setAuthCookie(res, token) {
    res.cookie(COOKIE_NAME, token, {
        ...getCookieOptions(),
        maxAge: COOKIE_MAX_AGE
    });
}


// Реєстрація користувача.
async function register(req, res) {
    try {
        const { username, email, password } = req.body;

        // Перевіряємо типи отриманих даних
        if (
            typeof username !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                message: "Заповніть усі поля"
            });
        }

        // Нормалізуємо username та email
        const normalizedUsername = username.trim();
        const normalizedEmail = email.trim().toLowerCase();

        // Перевірка username
        if (
            normalizedUsername.length < 3 ||
            normalizedUsername.length > 30
        ) {
            return res.status(400).json({
                message: "Username повинен містити від 3 до 30 символів"
            });
        }

        if (!/^[\p{L}\p{N}_-]+$/u.test(normalizedUsername)) {
            return res.status(400).json({
                message: "Username може містити літери, цифри, _ та -"
            });
        }

        // Перевірка email
        if (
            normalizedEmail.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
        ) {
            return res.status(400).json({
                message: "Некоректна електронна пошта"
            });
        }

        // Перевірка довжини пароля
        if (
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "Пароль повинен містити щонайменше 8 символів і не більше 72 байтів"
            });
        }

        // Заборона поширених паролів
        if (COMMON_PASSWORDS.has(password.toLowerCase())) {
            return res.status(400).json({
                message: "Цей пароль надто поширений. Оберіть інший"
            });
        }

        // Пароль не повинен збігатися з email
        if (password.toLowerCase() === normalizedEmail) {
            return res.status(400).json({
                message: "Пароль не повинен збігатися з email"
            });
        }

        // Хешування пароля
        const passwordHash = await bcrypt.hash(password, 12);

        const query = `
            INSERT INTO users (username, email, password_hash)
            VALUES ($1, $2, $3)
            RETURNING id, username, email, role, created_at
        `;

        const result = await pool.query(query, [
            normalizedUsername,
            normalizedEmail,
            passwordHash
        ]);

        const user = result.rows[0];
        const token = createToken(user);

        setAuthCookie(res, token);

        return res.status(201).json({
            message: "Реєстрація успішна",
            user
        });

    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                message: "Такий username або email уже використовується"
            });
        }

        console.error("Registration error:", error);

        return res.status(500).json({
            message: "Помилка під час реєстрації"
        });
    }
}


// Вхід користувача.
async function login(req, res) {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                message: "Введіть email та пароль"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const result = await pool.query(
            `
                SELECT id, username, email, password_hash, role, created_at
                FROM users
                WHERE LOWER(email) = $1
            `,
            [normalizedEmail]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                message: "Неправильний email або пароль"
            });
        }

        const user = result.rows[0];

        const passwordMatches = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatches) {
            return res.status(401).json({
                message: "Неправильний email або пароль"
            });
        }

        const token = createToken(user);

        setAuthCookie(res, token);

        delete user.password_hash;

        return res.status(200).json({
            message: "Вхід успішний",
            user
        });

    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            message: "Помилка під час входу"
        });
    }
}

// Вихід користувача.
function logout(req, res) {
    res.clearCookie(COOKIE_NAME, getCookieOptions());

    return res.status(200).json({
        message: "Ви успішно вийшли з акаунта"
    });
}

// Отримання інформації про поточного користувача.
async function getCurrentUser(req, res) {
    try {
        const result = await pool.query(
            `
                SELECT id, username, email, role, created_at
                FROM users
                WHERE id = $1
            `,
            [req.user.userId]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                message: "Користувача не знайдено"
            });
        }

        return res.status(200).json({
            user: result.rows[0]
        });

    } catch (error) {
        console.error("Get current user error:", error);

        return res.status(500).json({
            message: "Помилка отримання профілю"
        });
    }
}

module.exports = {
    register,
    login,
    logout,
    getCurrentUser
};
