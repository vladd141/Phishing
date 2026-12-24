
import { useNavigate } from "react-router-dom";

function AuthRequiredPage({ title, description }) {
    const navigate = useNavigate();

    return (
        <div className="auth-required-page">
            <div className="auth-required-content">
                <div className="auth-required-icon">
                </div>

                <h2>Необхідно авторизуватися</h2>

                <p>{description}</p>

                <div className="auth-required-actions">
                    <button
                        onClick={() => navigate("/login")}
                    >
                        Увійти
                    </button>

                    <button
                        onClick={() => navigate("/register")}
                    >
                        Реєстрація
                    </button>
                </div>
            </div>
        </div>
    );
}

export default AuthRequiredPage;
