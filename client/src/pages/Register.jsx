
import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";

function RegisterPage() {
    const { register } = useAuth();

    const [username, setUsername] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const commonPasswords = [
        "12345678",
        "password",
        "password123",
        "qwerty123",
        "123456789",
        "admin123",
        "11111111",
        "qwerty"
    ];

    async function handleSubmit(event) {
        event.preventDefault();

        setError("");

        const trimmedUsername = username.trim();
        const normalizedEmail = email.trim();

        // Перевірка імені користувача
        if (!trimmedUsername) {
            setError("Введіть ім'я користувача");
            return;
        }

        // Перевірка email
        if (!normalizedEmail) {
            setError("Введіть email");
            return;
        }

        if (normalizedEmail.length > 254) {
            setError("Email не повинен перевищувати 254 символи");
            return;
        }

        // Перевірка довжини пароля
        if (password.length < 8) {
            setError("Пароль повинен містити щонайменше 8 символів");
            return;
        }

        if (password.length > 128) {
            setError("Пароль не повинен перевищувати 128 символів");
            return;
        }

        // Перевірка поширених паролів
        if (commonPasswords.includes(password.toLowerCase())) {
            setError("Цей пароль надто поширений. Оберіть інший");
            return;
        }

        // Пароль не повинен збігатися з email
        if (password.toLowerCase() === normalizedEmail.toLowerCase()) {
            setError("Пароль не повинен збігатися з email");
            return;
        }

        // Перевірка підтвердження пароля
        if (password !== confirmPassword) {
            setError("Паролі не збігаються");
            return;
        }

        setLoading(true);

        try {
            await register(trimmedUsername, normalizedEmail, password);
            window.location.replace("/");
        } catch (error) {
            setError(error.message || "Не вдалося зареєструватися");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="auth-page">
            <div className="auth-card">
                <Link to="/" className="auth-back-link" title="На головну">
                    <ArrowLeft size={21} strokeWidth={2.8} />
                </Link>

                <div className="auth-logo">PD</div>

                <h1>Створення акаунта</h1>

                <p className="auth-subtitle">
                    Зареєструйтеся у Phishing Detector
                </p>

                <form onSubmit={handleSubmit}>
                    <label>Ім'я користувача</label>
                    <input
                        type="text"
                        value={username}
                        onChange={e => setUsername(e.target.value)}
                        placeholder="Ваше ім'я"
                        autoComplete="username"
                        required
                    />

                    <label>Email</label>
                    <input
                        type="email"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        placeholder="example@email.com"
                        maxLength={254}
                        autoComplete="email"
                        required
                    />

                    <label>Пароль</label>
                    <div className="password-input-wrapper">
                        <input
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            placeholder="Мінімум 8 символів"
                            minLength={8}
                            maxLength={128}
                            autoComplete="new-password"
                            required
                        />

                        <button
                            type="button"
                            className="password-toggle"
                            onClick={() => setShowPassword(!showPassword)}
                            aria-label={showPassword ? "Приховати пароль" : "Показати пароль"}
                        >
                            {showPassword
                                ? <EyeOff size={19} />
                                : <Eye size={19} />
                            }
                        </button>
                    </div>

                    <label>Підтвердження пароля</label>
                    <div className="password-input-wrapper">
                        <input
                            type={showConfirmPassword ? "text" : "password"}
                            value={confirmPassword}
                            onChange={e => setConfirmPassword(e.target.value)}
                            placeholder="Повторіть пароль"
                            maxLength={128}
                            autoComplete="new-password"
                            required
                        />

                        <button
                            type="button"
                            className="password-toggle"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            aria-label={showConfirmPassword ? "Приховати пароль" : "Показати пароль"}
                        >
                            {showConfirmPassword
                                ? <EyeOff size={19} />
                                : <Eye size={19} />
                            }
                        </button>
                    </div>

                    {error && (
                        <div className="auth-error" role="alert">
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        className="auth-submit"
                        disabled={loading}
                    >
                        {loading ? "Реєстрація..." : "Зареєструватися"}
                    </button>
                </form>

                <p className="auth-switch">
                    Уже маєте акаунт?{" "}
                    <Link to="/login">Увійти</Link>
                </p>
            </div>
        </div>
    );
}

export default RegisterPage;
