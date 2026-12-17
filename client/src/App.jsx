
import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";

import useScan from "./hooks/useScan";

import Sidebar from "./components/Sidebar";
import Header from "./components/Header";

import Dashboard from "./pages/Dashboard";
import HistoryPage from "./pages/History";
import StatisticsPage from "./pages/Statistics";

import "./App.css";

function App() {
    const navigate = useNavigate();
    const location = useLocation();

    const routes = {
        "/": "dashboard",
        "/history": "history",
        "/statistics": "statistics"
    };

    const activePage = routes[location.pathname] || "dashboard";

    useEffect(() => {
        if (!routes[location.pathname]) {
            navigate("/", { replace: true });
        }
    }, [location.pathname, navigate]);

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

    const navigation = [
        {
            id: "dashboard",
            label: "Головна"
        },
        {
            id: "history",
            label: "Історія сканувань"
        },
        {
            id: "statistics",
            label: "Статистика"
        }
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
                        onNavigateHistory={() => navigate("/history")}
                    />
                )}

                {activePage === "history" && (
                    <HistoryPage
                        historyKey={historyKey}
                        onHistoryCleared={handleHistoryCleared}
                    />
                )}

                {activePage === "statistics" && (
                    <StatisticsPage />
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
