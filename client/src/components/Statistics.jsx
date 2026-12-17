import { useEffect, useState } from "react";
import {
    ScanSearch,
    ShieldCheck,
    ShieldAlert,
    AlertTriangle,
    Activity,
    TrendingUp,
    Globe
} from "lucide-react";

function Statistics() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        async function fetchStats() {
            try {
                setLoading(true);
                setError("");

                const response = await fetch(
                    "http://localhost:3000/api/scans/stats"
                );

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(
                        result.message || "Не вдалося отримати статистику"
                    );
                }

                setData(result);

            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        }

        fetchStats();
    }, []);

    if (loading) {
        return (
            <div className="statistics-state">
                <Activity size={28} />
                <p>Завантаження статистики...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="statistics-state statistics-error">
                <AlertTriangle size={28} />
                <p>{error}</p>
                <button onClick={() => window.location.reload()}>
                    Оновити сторінку
                </button>
            </div>
        );
    }

    const stats = data.stats;
    const total = stats.totalScans;

    const safePercent = total
        ? (stats.safeCount / total) * 100
        : 0;

    const suspiciousPercent = total
        ? (stats.suspiciousCount / total) * 100
        : 0;

    const dangerousPercent = total
        ? (stats.dangerousCount / total) * 100
        : 0;
    const unevaluatedPercent = total
    ? (stats.unevaluatedCount / total) * 100
    : 0;
    const maxActivity = Math.max(
        ...data.weeklyActivity.map(day => day.count),
        1
    );

    function getStatusLabel(status) {
        const labels = {
            safe: "Безпечний",
            suspicious: "Підозрілий",
            dangerous: "Небезпечний"
        };

        return labels[status] || "Невідомий";
    }

    function getStatusClass(status) {
        return status || "unknown";
    }

    function formatDate(date) {
        return new Date(date).toLocaleDateString("uk-UA", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        });
    }

    return (
        <div className="statistics-page">

            {/* Заголовок */}
            <section className="statistics-intro">
                <div>
                    <span className="eyebrow">
                        SECURITY ANALYTICS
                    </span>

                    <h1>Статистика сканувань</h1>

                    <p>
                        Аналітика перевірених посилань
                        та виявлених потенційних загроз.
                    </p>
                </div>
            </section>

            {/* Основні показники */}
            <section className="stats-cards">

                <div className="stats-card">
                    <div className="stats-card-top">
                        <span>Усього сканувань</span>
                        <div className="stats-icon blue">
                            <ScanSearch size={21} />
                        </div>
                    </div>

                    <strong>{stats.totalScans}</strong>

                    <p>За весь час</p>
                </div>

                <div className="stats-card">
                    <div className="stats-card-top">
                        <span>Безпечні URL</span>
                        <div className="stats-icon green">
                            <ShieldCheck size={21} />
                        </div>
                    </div>

                    <strong>{stats.safeCount}</strong>

                    <p>{safePercent.toFixed(1)}% від усіх сканувань</p>
                </div>

                <div className="stats-card">
                    <div className="stats-card-top">
                        <span>Підозрілі URL</span>
                        <div className="stats-icon yellow">
                            <AlertTriangle size={21} />
                        </div>
                    </div>

                    <strong>{stats.suspiciousCount}</strong>

                    <p>{suspiciousPercent.toFixed(1)}% від усіх сканувань</p>
                </div>

                <div className="stats-card">
                    <div className="stats-card-top">
                        <span>Небезпечні URL</span>
                        <div className="stats-icon red">
                            <ShieldAlert size={21} />
                        </div>
                    </div>

                    <strong>{stats.dangerousCount}</strong>

                    <p>{dangerousPercent.toFixed(1)}% від усіх сканувань</p>
                </div>
                <div className="stats-card">
                    <div className="stats-card-top">
                        <span>Не оцінені URL</span>

                    <div className="stats-icon purple">
                    <Activity size={21} />
                </div>
            </div>

    <strong>{stats.unevaluatedCount}</strong>

    <p>
        {unevaluatedPercent.toFixed(1)}% від усіх сканувань
    </p>
</div>

            </section>

            {/* Графіки */}
            <section className="statistics-grid">

                {/* Розподіл статусів */}
                <div className="statistics-panel">
                    <div className="statistics-panel-heading">
                        <div>
                            <h2>Розподіл результатів</h2>
                            <p>Статуси всіх перевірених URL</p>
                        </div>
                    </div>

                    <div className="distribution-content">

                        <div
                            className="donut-chart"
                            style={{
                                background: total
                                ? `conic-gradient(
                                #22c55e 0% ${safePercent}%,
                                #f59e0b ${safePercent}% ${safePercent + suspiciousPercent}%,
                                #ef4444 ${safePercent + suspiciousPercent}%
                                    ${safePercent + suspiciousPercent + dangerousPercent}%,
                                #64748b ${safePercent + suspiciousPercent + dangerousPercent}%
                                    100%
                                )`
                                : "#26364d"
                            }}
                        >
                            <div className="donut-center">
                                <strong>{total}</strong>
                                <span>Сканувань</span>
                            </div>
                        </div>

                        <div className="distribution-legend">

                            <div>
                                <span className="legend-dot safe-dot"></span>
                                <span>Безпечні</span>
                                <strong>{stats.safeCount}</strong>
                            </div>

                            <div>
                                <span className="legend-dot suspicious-dot"></span>
                                <span>Підозрілі</span>
                                <strong>{stats.suspiciousCount}</strong>
                            </div>

                            <div>
                                <span className="legend-dot dangerous-dot"></span>
                                <span>Небезпечні</span>
                                <strong>{stats.dangerousCount}</strong>
                            </div>

                        </div>
                    </div>
                </div>

                {/* Середній ризик */}
                <div className="statistics-panel risk-statistics-panel">
                    <div className="statistics-panel-heading">
                        <div>
                            <h2>Середній рівень ризику</h2>
                            <p>Середній Risk Score усіх URL</p>
                        </div>

                        <div className="stats-icon purple">
                            <TrendingUp size={21} />
                        </div>
                    </div>

                    <div className="average-risk">
                        <strong>{stats.averageRiskScore}</strong>
                        <span>/ 100</span>
                    </div>

                    <div className="average-risk-progress">
                        <div
                            style={{
                                width: `${Math.min(
                                    Math.max(stats.averageRiskScore, 0),
                                    100
                                )}%`
                            }}
                        />
                    </div>

                    <p className="risk-description">
                        Середнє значення оцінки ризику
                        за всіма виконаними скануваннями.
                    </p>
                </div>

            </section>

            {/* Активність за 7 днів */}
            <section className="statistics-panel activity-panel">

                <div className="statistics-panel-heading">
                    <div>
                        <h2>Активність сканувань</h2>
                        <p>Кількість перевірок за останні 7 днів</p>
                    </div>

                    <div className="stats-icon blue">
                        <Activity size={21} />
                    </div>
                </div>

                <div className="activity-chart">
                    {data.weeklyActivity.map(day => {
                        const height = day.count
                            ? Math.max(
                                (day.count / maxActivity) * 100,
                                5
                            )
                            : 0;

                        return (
                            <div
                                className="activity-column"
                                key={day.date}
                            >
                                <span className="activity-count">
                                    {day.count}
                                </span>

                                <div className="activity-bar-wrapper">
                                    <div
                                        className="activity-bar"
                                        style={{
                                            height: `${height}%`
                                        }}
                                    />
                                </div>

                                <span className="activity-day">
                                    {new Date(
                                        `${day.date}T00:00:00`
                                    ).toLocaleDateString("uk-UA", {
                                        weekday: "short"
                                    })}
                                </span>
                            </div>
                        );
                    })}
                </div>

            </section>

            {/* Найризикованіші URL */}
            <section className="statistics-panel risky-urls-panel">

                <div className="statistics-panel-heading">
                    <div>
                        <h2>Найризикованіші посилання</h2>
                        <p>П'ять URL з найбільшим Risk Score</p>
                    </div>

                    <div className="stats-icon red">
                        <Globe size={21} />
                    </div>
                </div>

                {data.topRiskyUrls.length === 0 ? (
                    <p className="statistics-empty">
                        Поки що немає даних про сканування.
                    </p>
                ) : (
                    <div className="risky-table-wrapper">
                        <table className="risky-table">
                            <thead>
                                <tr>
                                    <th>URL-адреса</th>
                                    <th>Risk Score</th>
                                    <th>Статус</th>
                                    <th>Дата</th>
                                </tr>
                            </thead>

                            <tbody>
                                {data.topRiskyUrls.map(scan => (
                                    <tr key={scan.id}>
                                        <td className="risky-url">
                                            {scan.url}
                                        </td>

                                        <td>
                                            <strong className="risk-number">
                                                {scan.risk_score}/100
                                            </strong>
                                        </td>

                                        <td>
                                            <span
                                                className={`risk-status ${getStatusClass(
                                                    scan.status
                                                )}`}
                                            >
                                                {getStatusLabel(scan.status)}
                                            </span>
                                        </td>

                                        <td className="risky-date">
                                            {formatDate(scan.created_at)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

            </section>

        </div>
    );
}

export default Statistics;