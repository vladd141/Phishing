import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";

function LoginPage() {
    const { login } = useAuth();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();

        setError("");
        setLoading(true);

        try {
            await login(email, password);
            window.location.replace("/");
        } catch (error) {
            setError(error.message || "Не вдалося увійти");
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

                <h1>З поверненням!</h1>
                <p className="auth-subtitle">
                    Увійдіть до свого облікового запису
                </p>

                <form onSubmit={handleSubmit}>
                    <label htmlFor="login-email">Email</label>
                    <input
                        id="login-email"
                        type="email"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        placeholder="example@email.com"
                        autoComplete="email"
                        required
                    />

                    <label htmlFor="login-password">Пароль</label>

                    <div className="password-input-wrapper">
                        <input
                            id="login-password"
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            placeholder="Введіть пароль"
                            autoComplete="current-password"
                            required
                        />

                        <button
                            type="button"
                            className="password-toggle"
                            onClick={() => setShowPassword(prev => !prev)}
                            title={showPassword ? "Приховати пароль" : "Показати пароль"}
                            aria-label={showPassword ? "Приховати пароль" : "Показати пароль"}
                            aria-pressed={showPassword}
                        >
                            {showPassword ? (
                                <EyeOff size={19} />
                            ) : (
                                <Eye size={19} />
                            )}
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
                        {loading ? "Вхід..." : "Увійти"}
                    </button>
                </form>

                <p className="auth-switch">
                    Ще не маєте акаунта?{" "}
                    <Link to="/register">Зареєструватися</Link>
                </p>
            </div>
        </div>
    );
}

export default LoginPage;