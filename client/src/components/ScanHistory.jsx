
import { useState, useEffect } from "react";

function ScanHistory({ onHistoryCleared = () => {} } = {}) {
    const [scans, setScans] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [clearing, setClearing] = useState(false);
    const [clearError, setClearError] = useState("");
    const [selectedScan, setSelectedScan] = useState(null);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [detailsError, setDetailsError] = useState("");

    async function fetchScans() {
        try {
            setLoading(true);
            setError("");

            const response = await fetch(
                "http://localhost:3000/api/scans"
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Помилка отримання історії");
            }

            setScans(data.scans || []);

        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    }
    async function clearHistory() {
    const confirmed = window.confirm(
        "Ви впевнені, що хочете видалити всю історію сканувань? Цю дію неможливо скасувати."
    );

    if (!confirmed) return;

    try {
        setClearing(true);
        setClearError("");

        const response = await fetch(
            "http://localhost:3000/api/scans",
            {
                method: "DELETE"
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Не вдалося очистити історію"
            );
        }

        // Очищаємо історію локально.
        setScans([]);

        // Закриваємо відкриті деталі сканування.
        setSelectedScan(null);

        // Очищаємо помилки деталей.
        setDetailsError("");

        // Повідомляємо App.jsx про очищення.
        onHistoryCleared();

    } catch (error) {
        setClearError(
            error.message || "Не вдалося очистити історію"
        );
    } finally {
        setClearing(false);
    }
}

    async function fetchScanDetails(id) {
        try {
            setDetailsLoading(true);
            setDetailsError("");
            setSelectedScan(null);

            const response = await fetch(
                `http://localhost:3000/api/scans/${id}`
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Помилка отримання деталей");
            }

            setSelectedScan(data);

        } catch (error) {
            setDetailsError(error.message);
        } finally {
            setDetailsLoading(false);
        }
    }

    useEffect(() => {
        fetchScans();
    }, []);

    function getStatusText(status) {
    const statuses = {
        safe: "Низький ризик",
        suspicious: "Підозріле посилання",
        dangerous: "Високий ризик",
        unknown: "Невизначений результат",
        invalid: "Недійсний домен"
    };

    return statuses[status] || "Невідомий статус";
}

    function getStatusColor(status) {
    const colors = {
        safe: "#22c55e",
        suspicious: "#f59e0b",
        dangerous: "#ef4444",
        unknown: "#94a3b8",
        invalid: "#ef4444"
    };

    return colors[status] || "#94a3b8";
}

    function getSslStatus(ssl) {
        if (!ssl) return "Інформація недоступна";

        if (ssl.valid === true) return "Сертифікат дійсний";
        if (ssl.valid === false) return "Сертифікат недійсний";

        const statuses = {
            valid: "Сертифікат дійсний",
            invalid: "Сертифікат недійсний",
            not_applicable: "Не застосовується",
            error: "Не вдалося перевірити"
        };

        return statuses[ssl.status] || "Невідомий статус";
    }

    function getSslColor(ssl) {
        if (ssl?.valid === true || ssl?.status === "valid") {
            return "#22c55e";
        }

        if (ssl?.valid === false || ssl?.status === "invalid") {
            return "#ef4444";
        }

        return "#f59e0b";
    }

    function getDomainStatus(domain) {
        if (!domain) return "Інформація недоступна";

        const statuses = {
            checked: "Дані отримано",
            unavailable: "Дані тимчасово недоступні",
            not_found: "Домен не знайдено в RDAP",
            unsupported: "Перевірка не підтримується"
        };

        return statuses[domain.status] || "Невідомий статус";
    }

    function getRedirectStatus(redirect) {
        if (!redirect) return "Інформація недоступна";

        const statuses = {
            completed: "Перевірку завершено",
            error: "Помилка під час перевірки",
            unavailable: "Перевірка недоступна",
            not_applicable: "Не застосовується"
        };

        return statuses[redirect.status] || "Невідомий статус";
    }

    function getRedirectColor(redirect) {
        if (!redirect) return "#94a3b8";

        if (redirect.status === "completed") {
            return redirect.domainChanged ? "#f59e0b" : "#22c55e";
        }

        return "#f59e0b";
    }

    function RedirectDetails({ redirect }) {
        if (!redirect) {
            return (
                <div className="history-analysis-panel">
                    <h3>Redirect Analysis</h3>
                    <p>Інформація про перенаправлення недоступна.</p>
                </div>
            );
        }

        const redirects = Array.isArray(redirect.redirects)
            ? redirect.redirects
            : [];

        return (
            <div className="history-analysis-panel">
                <h3>Redirect Analysis</h3>

                <div className="redirect-summary">
                    <div className="redirect-stat">
                        <span>Кількість переходів</span>
                        <strong>
                            {redirect.redirectCount ?? redirects.length}
                        </strong>
                    </div>

                    <div className="redirect-stat">
                        <span>Зміна домену</span>
                        <strong
                            style={{
                                color: redirect.domainChanged
                                    ? "#f59e0b"
                                    : "#22c55e"
                            }}
                        >
                            {redirect.domainChanged ? "Так" : "Ні"}
                        </strong>
                    </div>
                </div>

                <strong
                    className="analysis-value redirect-status"
                    style={{ color: getRedirectColor(redirect) }}
                >
                    {getRedirectStatus(redirect)}
                </strong>

                {redirect.originalUrl && (
                    <div className="redirect-url">
                        <span>Початковий URL</span>
                        <p>{redirect.originalUrl}</p>
                    </div>
                )}

                {redirect.finalUrl && (
                    <div className="redirect-url">
                        <span>Кінцевий URL</span>
                        <p>{redirect.finalUrl}</p>
                    </div>
                )}

                {redirect.status === "completed" && redirects.length === 0 && (
                    <p>
                        Перенаправлень не виявлено.
                    </p>
                )}

                {redirects.length > 0 && (
                    <div className="redirect-chain">
                        <h4>Ланцюжок перенаправлень</h4>

                        {redirects.map((item, index) => (
                            <div className="redirect-item" key={index}>
                                <div className="redirect-item-top">
                                    <span className="redirect-number">
                                        Перехід {index + 1}
                                    </span>

                                    <span className="redirect-code">
                                        HTTP {item.statusCode}
                                    </span>
                                </div>

                                <div className="redirect-address">
                                    <span>Звідки:</span>
                                    <p>{item.from}</p>
                                </div>

                                <div className="redirect-arrow">↓</div>

                                <div className="redirect-address">
                                    <span>Куди:</span>
                                    <p>{item.to}</p>
                                </div>

                                <div className="redirect-domains">
                                    <span>
                                        {item.fromDomain || "Невідомий домен"}
                                    </span>

                                    <span>→</span>

                                    <span>
                                        {item.toDomain || "Невідомий домен"}
                                    </span>

                                    {item.domainChanged && (
                                        <strong>Зміна домену</strong>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {redirect.domainChanged && (
                    <p className="redirect-warning">
                        Виявлено перехід на інший основний домен.
                        Це може бути додатковою ознакою ризику
                    </p>
                )}

                {redirect.error && (
                    <p className="redirect-error">
                        {redirect.error}
                    </p>
                )}
            </div>
        );
    }

    return (
        <section className="history-widget">

            <div className="history-widget-heading">
    <h2>Історія сканувань</h2>

<div className="history-actions">
    <button
        onClick={clearHistory}
        disabled={loading || clearing || scans.length === 0}
        className="history-clear-button"
    >
        {clearing ? "Очищення..." : "Очистити історію"}
    </button>
</div>
</div>

{clearError && (
    <p className="history-error">{clearError}</p>
)}

            {loading && <p>Завантаження історії...</p>}

            {error && (
                <p className="history-error">{error}</p>
            )}

            {!loading && !error && scans.length === 0 && (
                <p className="empty-message">
                    Історія сканувань поки порожня.
                </p>
            )}

            {!loading && !error && scans.length > 0 && (
                <div className="history-table-wrapper">
                    <table className="history-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>URL</th>
                                <th>Ризик</th>
                                <th>Статус</th>
                                <th>Дата</th>
                                <th>Дія</th>
                            </tr>
                        </thead>

                        <tbody>
                            {scans.map((scan, index) => (
        <tr key={scan.id}>
            <td>{index + 1}</td>

            <td className="history-url">
                {scan.url}
            </td>

            <td>
                {scan.risk_score !== null && scan.risk_score !== undefined
                    ? `${scan.risk_score}/100`
                    : "Не визначено"}
            </td>

            <td>
                <span
                    style={{
                        color: getStatusColor(scan.status),
                        fontWeight: "bold"
                    }}
                >
                    {getStatusText(scan.status)}
                </span>
            </td>

            <td>
                {new Date(scan.created_at).toLocaleString("uk-UA")}
            </td>

            <td>
                <button
                    onClick={() => fetchScanDetails(scan.id)}
                    className="history-details-button"
                >
                    Деталі
                </button>
            </td>
        </tr>
    ))}
</tbody>
                    </table>
                </div>
            )}

            {detailsLoading && (
                <p className="history-loading">
                    Завантаження деталей сканування...
                </p>
            )}

            {detailsError && (
                <p className="history-error">
                    {detailsError}
                </p>
            )}

            {selectedScan?.scan && (
                <section className="history-details">

                    <div className="history-details-heading">
                        <h2>
                            Деталі сканування №{selectedScan.scan.id}
                        </h2>

                        <button
                            onClick={() => setSelectedScan(null)}
                            className="history-close-button"
                        >
                            Закрити
                        </button>
                    </div>

                    <div className="history-detail-row">
                        <strong>URL:</strong>
                        <span>{selectedScan.scan.url}</span>
                    </div>

                    <div className="history-detail-row">
                        <strong>Оцінка ризику:</strong>
                        <span>
                            {selectedScan.scan.risk_score !== null &&
                            selectedScan.scan.risk_score !== undefined
                            ? `${selectedScan.scan.risk_score}/100`
                            : "Не визначено"}
                            </span>                    
                        </div>

                    <div className="history-detail-row">
                        <strong>Статус:</strong>
                        <span
                            style={{
                                color: getStatusColor(selectedScan.scan.status),
                                fontWeight: "bold"
                            }}
                        >
                            {getStatusText(selectedScan.scan.status)}
                        </span>
                    </div>

                    <div className="history-detail-row">
                        <strong>Дата:</strong>
                        <span>
                            {new Date(
                                selectedScan.scan.created_at
                            ).toLocaleString("uk-UA")}
                        </span>
                    </div>

                    {/* SSL */}
                    {(() => {
                        const ssl =
                            selectedScan.scan.sslInfo ??
                            selectedScan.scan.ssl_info;

                        return (
                            <div className="history-analysis-panel">
                                <h3>SSL-сертифікат</h3>

                                <strong style={{ color: getSslColor(ssl) }}>
                                    {getSslStatus(ssl)}
                                </strong>

                                {ssl?.daysUntilExpiry != null && (
                                    <p>
                                        Днів до завершення:
                                        {" "}
                                        {ssl.daysUntilExpiry}
                                    </p>
                                )}

                                {ssl?.error && <p>{ssl.error}</p>}
                                {ssl?.reason && <p>{ssl.reason}</p>}
                            </div>
                        );
                    })()}

                    {/* Вік домену */}
                    {(() => {
                        const domain =
                            selectedScan.scan.domainInfo ??
                            selectedScan.scan.domain_info;

                        return (
                            <div className="history-analysis-panel">
                                <h3>Інформація про домен</h3>

                                <strong>
                                    {domain?.status === "checked" &&
                                    domain.ageDays != null
                                        ? `${domain.ageDays} днів`
                                        : getDomainStatus(domain)}
                                </strong>

                                {domain?.status === "checked" && (
                                    <>
                                        {domain.ageYears != null && (
                                            <p>
                                                Вік у роках: {domain.ageYears}
                                            </p>
                                        )}

                                        <p>
                                            Додатковий ризик:
                                            {" "}
                                            +{domain.riskPoints || 0} балів
                                        </p>
                                    </>
                                )}

                                {domain?.reason && (
                                    <p>{domain.reason}</p>
                                )}
                            </div>
                        );
                    })()}

                    {/* Redirect Analysis */}
                    <RedirectDetails
                        redirect={
                            selectedScan.scan.redirectInfo ??
                            selectedScan.scan.redirect_info
                        }
                    />

                    {/* Виявлені ознаки */}
                    <h3>Виявлені ознаки</h3>

                    {!selectedScan.details ||
                    selectedScan.details.length === 0 ? (
                        <p className="empty-message">
                            Під час аналізу підозрілих ознак не виявлено.
                        </p>
                    ) : (
                        <ul className="history-feature-list">
                            {selectedScan.details.map((detail, index) => (
                                <li key={index}>
                                    <strong>{detail.feature}</strong>

                                    {" — "}

                                    {detail.risk_points > 0
                                        ? `+${detail.risk_points} балів`
                                        : "0 балів"}

                                    <p>{detail.description}</p>
                                </li>
                            ))}
                        </ul>
                    )}

                </section>
            )}

        </section>
    );
}

export default ScanHistory;
