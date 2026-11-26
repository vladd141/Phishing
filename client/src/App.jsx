
import { useState } from "react";
import ScanHistory from "./components/ScanHistory";
import "./App.css";
import {
    ShieldCheck,
    LayoutDashboard,
    History,
    ChartNoAxesCombined,
    Settings,
    ScanSearch,
    Link2,
    ArrowUpRight,
    Activity,
    Globe,
    LockKeyhole,
    Database,
    Info
} from "lucide-react";
function App() {
    const [url, setUrl] = useState("");
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [historyKey, setHistoryKey] = useState(0);
    const [activePage, setActivePage] = useState("dashboard");

    async function handleScan() {
        setResult(null);
        setError("");

        if (!url.trim()) {
            setError("Введіть посилання для перевірки");
            return;
        }

        try {
            setLoading(true);

            const response = await fetch(
                "http://localhost:3000/api/scans",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        url: url.trim()
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Помилка сервера");
            }

            setResult(data.result);
            setHistoryKey(prev => prev + 1);

        } catch (error) {
            setError(error.message || "Не вдалося виконати перевірку");
        } finally {
            setLoading(false);
        }
    }

    function getStatusText(status) {
        const statuses = {
            safe: "Низький ризик",
            suspicious: "Підозріле посилання",
            dangerous: "Високий ризик"
        };

        return statuses[status] || "Невідомий статус";
    }

    function getStatusColor(status) {
        const colors = {
            safe: "#22c55e",
            suspicious: "#f59e0b",
            dangerous: "#ef4444"
        };

        return colors[status] || "#94a3b8";
    }

    const navigation = [
    {
        id: "dashboard",
        label: "Головна",
        icon: <LayoutDashboard size={20} />
    },
    {
        id: "history",
        label: "Історія сканувань",
        icon: <History size={20} />
    },
    {
        id: "statistics",
        label: "Статистика",
        icon: <ChartNoAxesCombined size={20} />
    },
    {
        id: "settings",
        label: "Налаштування",
        icon: <Settings size={20} />
    }
];

    return (
        <div className="app-layout">

            {/* Бічна панель */}
            <aside className="sidebar">

                <div className="brand">
                    <div className="brand-icon">
                        <span>⌑</span>
                    </div>

                    <div>
                        <h2>Phishing Detector</h2>
                        <span>Security platform</span>
                    </div>
                </div>

                <div className="sidebar-section">
                    <p className="sidebar-heading">МЕНЮ</p>

                    <nav className="sidebar-nav">
                        {navigation.map(item => (
                            <button
                                key={item.id}
                                className={
                                    activePage === item.id
                                        ? "nav-item active"
                                        : "nav-item"
                                }
                                onClick={() => setActivePage(item.id)}
                            >
                                <span className="nav-icon">
                                    {item.icon}
                                </span>

                                {item.label}
                            </button>
                        ))}
                    </nav>
                </div>

                <div className="sidebar-bottom">
                    <div className="system-status">
                        <span className="status-dot"></span>
                        <div>
                            <strong>Система активна</strong>
                            <span>API connection</span>
                        </div>
                    </div>

                    <div className="sidebar-version">
                        Phishing Detector v1.0
                    </div>
                </div>

            </aside>

            {/* Основна частина */}
            <main className="main-content">

                <header className="topbar">
                    <div>
                        <span className="breadcrumb">
                            WORKSPACE / {activePage.toUpperCase()}
                        </span>
                        <h2>
                            {navigation.find(
                                item => item.id === activePage
                            )?.label}
                        </h2>
                    </div>

                    <div className="topbar-right">
                        <span className="online-indicator">
                            <span className="status-dot"></span>
                            Online
                        </span>
                    </div>
                </header>

                {activePage === "dashboard" && (
                    <div className="dashboard">

                        <section className="welcome-section">
                            <div>
                                <span className="eyebrow">
                                    WEB SECURITY ANALYSIS
                                </span>

                                <h1>
                                    Phishing  <span> Detector </span>
                                </h1>

                                <p>
                                    Перевіряй підозрілі посилання,
                                    аналізуй домени та виявляй
                                    потенційні загрози.
                                </p>
                            </div>
                        </section>

                        {/* Форма сканування */}
                        <section className="scan-card">

                            <div className="scan-card-heading">
                                <div className="scan-heading-icon">
                                    ⌕
                                </div>

                                <div>
                                    <h2>Перевірка посилання</h2>
                                    <p>
                                        Введіть URL-адресу для аналізу
                                    </p>
                                </div>
                            </div>

                            <div className="scan-input-wrapper">
                                <span className="input-icon">↗</span>

                                <input
                                    type="text"
                                    value={url}
                                    onChange={event =>
                                        setUrl(event.target.value)
                                    }
                                    onKeyDown={event => {
                                        if (event.key === "Enter") {
                                            handleScan();
                                        }
                                    }}
                                    placeholder="https://example.com"
                                />

                                <button
                                    onClick={handleScan}
                                    disabled={loading}
                                    className="scan-button"
                                >
                                    {loading
                                        ? "Перевірка..."
                                        : "Перевірити"}
                                    <span>→</span>
                                </button>
                            </div>

                            <div className="scan-hint">
                                <span>ⓘ</span>
                                Аналізуйте URL перед переходом
                                        на незнайомі сайти.
                            </div>

                            {error && (
                                <div className="error-message">
                                    {error}
                                </div>
                            )}

                        </section>

                        {/* Результат сканування */}
                        {result && (
                            <section className="result-card">

                                <div className="section-heading">
                                    <div>
                                        <span className="eyebrow">
                                            SCAN RESULT
                                        </span>
                                        <h2>Результат аналізу</h2>
                                    </div>

                                    <span
                                        className="result-status"
                                        style={{
                                            color: getStatusColor(
                                                result.status
                                            )
                                        }}
                                    >
                                        {getStatusText(result.status)}
                                    </span>
                                </div>

                                <div className="result-url">
                                    <span>Перевірене посилання</span>
                                    <strong>{result.url}</strong>
                                </div>

                                <div className="risk-score">
                                    <div>
                                        <span>Оцінка ризику</span>
                                        <strong>
                                            {result.riskScore}
                                            <small>/100</small>
                                        </strong>
                                    </div>

                                    <div className="risk-progress">
                                        <div
                                            style={{
                                                width: `${result.riskScore}%`,
                                                background:
                                                    getStatusColor(
                                                        result.status
                                                    )
                                            }}
                                        />
                                    </div>
                                </div>

                                <h3>Виявлені ознаки</h3>

                                {result.features.length === 0 ? (
                                    <p className="empty-message">
                                        Під час базового аналізу
                                        підозрілих ознак не виявлено.
                                    </p>
                                ) : (
                                    <div className="feature-list">
                                        {result.features.map(
                                            (feature, index) => (
                                                <div
                                                    className="feature-item"
                                                    key={index}
                                                >
                                                    <div>
                                                        <strong>
                                                            {feature.feature}
                                                        </strong>
                                                        <p>
                                                            {feature.description}
                                                        </p>
                                                    </div>

                                                    <span>
                                                        +{feature.riskPoints}
                                                    </span>
                                                </div>
                                            )
                                        )}
                                    </div>
                                )}

                                <p className="result-disclaimer">
                                    Це попередня евристична оцінка.
                                    Вона не гарантує безпечність сайту.
                                </p>

                            </section>
                        )}

                        {/* Останні сканування */}
                        <section className="history-section">
                            <div className="section-heading">
                                <div>
                                    <span className="eyebrow">
                                        ACTIVITY
                                    </span>
                                    <h2>Останні сканування</h2>
                                </div>

                                <button
                                    className="text-button"
                                    onClick={() =>
                                        setActivePage("history")
                                    }
                                >
                                    Уся історія →
                                </button>
                            </div>

                            <div className="history-card">
                                <ScanHistory key={historyKey} />
                            </div>
                        </section>

                        {/* Додаткові можливості */}
                        <section className="features-section">
                            <div className="section-heading">
                                <div>
                                    <span className="eyebrow">
                                        MORE PROTECTION
                                    </span>
                                    <h2>Можливості платформи</h2>
                                </div>
                            </div>

                            <div className="feature-cards">

                                <div className="feature-card">
                                    <div className="feature-card-icon">
                                        ◈
                                    </div>
                                    <h3>Domain Analysis</h3>
                                    <p>
                                        Реєстратор, вік домену
                                        та інформація про власника.
                                    </p>
                                    <span>Незабаром</span>
                                </div>

                                <div className="feature-card">
                                    <div className="feature-card-icon">
                                        ◉
                                    </div>
                                    <h3>SSL Analysis</h3>
                                    <p>
                                        Перевірка сертифікатів
                                        та їхньої дійсності.
                                    </p>
                                    <span>Незабаром</span>
                                </div>

                                <div className="feature-card">
                                    <div className="feature-card-icon">
                                        ⛨
                                    </div>
                                    <h3>Threat Intelligence</h3>
                                    <p>
                                        Перевірка репутації доменів
                                        за зовнішніми базами загроз.
                                    </p>
                                    <span>Незабаром</span>
                                </div>

                            </div>
                        </section>

                    </div>
                )}

                {activePage !== "dashboard" && (
                    <section className="placeholder-page">
                        <div className="placeholder-icon">◈</div>
                        <h1>
                            {navigation.find(
                                item => item.id === activePage
                            )?.label}
                        </h1>
                        <p>
                            Цей розділ ми реалізуємо на наступному етапі.
                        </p>

                        <button
                            className="scan-button"
                            onClick={() => setActivePage("dashboard")}
                        >
                            ← Повернутися на головну
                        </button>

                        {activePage === "history" && (
                            <div className="history-card full-history">
                                <ScanHistory key={historyKey} />
                            </div>
                        )}
                    </section>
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
