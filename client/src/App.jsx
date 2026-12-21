
import { useState } from "react";
import { useNavigate, useLocation, Navigate } from "react-router-dom";
import AuthRequiredPage from "./components/AuthRequiredPage";

import { useAuth } from "./context/AuthContext";

import useScan from "./hooks/useScan";

import Sidebar from "./components/Sidebar";
import Header from "./components/Header";

import Dashboard from "./pages/Dashboard";
import HistoryPage from "./pages/History";
import StatisticsPage from "./pages/Statistics";

import LoginPage from "./pages/Login";
import RegisterPage from "./pages/Register";

import "./App.css";

function App() {
    const navigate = useNavigate();
    const location = useLocation();

    const { isAuthenticated, authLoading } = useAuth();

    const [authMessage, setAuthMessage] = useState("");

    const handleNavigation = (path) => {
        if (
            !isAuthenticated &&
            (path === "/history" || path === "/statistics")
        ) {
            setAuthMessage(
                "Щоб переглядати цю сторінку, увійдіть у свій акаунт або зареєструйтеся."
            );
            return;
        }

        setAuthMessage("");
        navigate(path);
    };

    const {
        url,
        setUrl,
        result,
        loading,
        error,
        historyKey,
        handleScan,
        handleHistoryCleared
    } = useScan();

    const routes = {
        "/": "dashboard",
        "/history": "history",
        "/statistics": "statistics"
    };

    const activePage = routes[location.pathname];

    if (authLoading) {
        return (
            <div className="auth-loading-screen">
                Завантаження...
            </div>
        );
    }

    if (location.pathname === "/login") {
        return isAuthenticated
            ? <Navigate to="/" replace />
            : <LoginPage />;
    }

    if (location.pathname === "/register") {
        return isAuthenticated
            ? <Navigate to="/" replace />
            : <RegisterPage />;
    }

    if (!activePage) {
        return <Navigate to="/" replace />;
    }

    const navigation = [
        { id: "dashboard", label: "Головна" },
        { id: "history", label: "Історія сканувань" },
        { id: "statistics", label: "Статистика" }
    ];

    const pageTitle = navigation.find(
        item => item.id === activePage
    )?.label;

    return (
        <div className="app-layout">

            <Sidebar
                activePage={activePage}
                navigate={navigate}
            />

            <main className="main-content">

                <Header
                    activePage={activePage}
                    pageTitle={pageTitle}
                />

                {authMessage && (
                    <div className="auth-notice">
                        <span>{authMessage}</span>

                        <button onClick={() => setAuthMessage("")}>
                            ✕
                        </button>

                        <button onClick={() => navigate("/login")}>
                            Увійти
                        </button>

                        <button onClick={() => navigate("/register")}>
                            Реєстрація
                        </button>
                    </div>
                )}

                {activePage === "dashboard" && (
                    <Dashboard
                        url={url}
                        setUrl={setUrl}
                        result={result}
                        loading={loading}
                        error={error}
                        handleScan={handleScan}
                        historyKey={historyKey}
                        handleHistoryCleared={handleHistoryCleared}
                        onNavigateHistory={() => handleNavigation("/history")}
                    />
                )}

                {activePage === "history" && (
    isAuthenticated ? (
        <HistoryPage
            historyKey={historyKey}
            onHistoryCleared={handleHistoryCleared}
        />
    ) : (
        <AuthRequiredPage
            title="Історія сканувань"
            description="Увійдіть або зареєструйтеся, щоб переглядати історію сканувань."
        />
    )
)}

                {activePage === "statistics" && (
    isAuthenticated ? (
        <StatisticsPage />
    ) : (
        <AuthRequiredPage
            title="Статистика"
            description="Увійдіть або зареєструйтеся, щоб переглядати статистику сканувань."
        />
    )
)}
                <footer className="footer">
                    Phishing Detector © 2026
                    <span>Web Security Platform</span>
                </footer>

            </main>

        </div>
    );
}

export default App;
