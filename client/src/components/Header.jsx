
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function Header({ activePage, pageTitle }) {
    const navigate = useNavigate();
    const { user, authLoading, isAuthenticated, logout } = useAuth();

    async function handleLogout() {
    try {
        await logout();
        window.location.replace("/");
    } catch (error) {
        console.error("Помилка виходу:", error);
    }
}

    return (
        <header className="topbar">
            <div>
                <span className="breadcrumb">
                    WORKSPACE / {activePage.toUpperCase()}
                </span>

                <h2>{pageTitle}</h2>
            </div>

            <div className="topbar-actions">
                {authLoading ? (
                    <span className="auth-loading">
                        Завантаження...
                    </span>
                ) : isAuthenticated ? (
                    <>
                        <span className="topbar-username">
                            <span className="user-avatar">
                                {user?.username?.charAt(0).toUpperCase()}
                            </span>

                            {user?.username}
                        </span>

                        <button
                            className="auth-button logout-button"
                            onClick={handleLogout}
                        >
                            Вийти
                        </button>
                    </>
                ) : (
                    <>
                        <button
                            className="auth-button login-button"
                            onClick={() => navigate("/login")}
                        >
                            Увійти
                        </button>

                        <button
                            className="auth-button register-button"
                            onClick={() => navigate("/register")}
                        >
                            Реєстрація
                        </button>
                    </>
                )}
            </div>
        </header>
    );
}

export default Header;

