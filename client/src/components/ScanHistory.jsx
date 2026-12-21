
import { useState, useEffect } from "react";
import apiFetch from "../services/api";

function ScanHistory({ onHistoryCleared = () => { } } = {}) {
    const [scans, setScans] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [clearing, setClearing] = useState(false);
    const [clearError, setClearError] = useState("");
    const [selectedScan, setSelectedScan] = useState(null);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [detailsError, setDetailsError] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [sortOrder, setSortOrder] = useState("newest");
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    async function fetchScans() {
        try {
            setLoading(true);
            setError("");

            const data = await apiFetch("/scans");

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

            await apiFetch("/scans", {
                method: "DELETE"
            });

            setScans([]);
            setSelectedScan(null);
            setDetailsError("");
            setCurrentPage(1);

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

            const data = await apiFetch(`/scans/${id}`);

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
    useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, statusFilter, sortOrder]);

    const filteredScans = [...scans]
        .filter(scan => {
            const matchesSearch = scan.url
                ?.toLowerCase()
                .includes(searchQuery.trim().toLowerCase());

            const matchesStatus =
                statusFilter === "all" ||
                scan.status === statusFilter;

            return matchesSearch && matchesStatus;
        })
        .sort((a, b) => {
            if (sortOrder === "newest") {
                return new Date(b.created_at) - new Date(a.created_at);
            }

            if (sortOrder === "oldest") {
                return new Date(a.created_at) - new Date(b.created_at);
            }

            if (sortOrder === "highest") {
                return (b.risk_score ?? -1) - (a.risk_score ?? -1);
            }

            if (sortOrder === "lowest") {
                return (a.risk_score ?? 101) - (b.risk_score ?? 101);
            }

            return 0;
        });

    // ПАГІНАЦІЯ
    const totalPages = Math.ceil(filteredScans.length / itemsPerPage);

    const startIndex = (currentPage - 1) * itemsPerPage;

    const paginatedScans = filteredScans.slice(
        startIndex,
        startIndex + itemsPerPage
    );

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

            <div className="history-filters">
                <div className="history-filter-group">
                    <label htmlFor="history-search">
                        Пошук в історії
                    </label>

                    <div className="history-search">
                        <input
                            id="history-search"
                            type="text"
                            placeholder="Пошук за URL..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>

                <div className="history-filter-group">
                    <label htmlFor="history-status">
                        Фільтр за статусом
                    </label>

                    <select
                        id="history-status"
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value)}
                    >
                        <option value="all">Усі результати</option>
                        <option value="safe">Низький ризик</option>
                        <option value="suspicious">Підозрілі</option>
                        <option value="dangerous">Високий ризик</option>
                        <option value="unknown">Невизначені</option>
                        <option value="invalid">Недійсний домен</option>
                    </select>
                </div>

                <div className="history-filter-group">
                    <label htmlFor="history-sort">
                        Сортування
                    </label>

                    <select
                        id="history-sort"
                        value={sortOrder}
                        onChange={e => setSortOrder(e.target.value)}
                    >
                        <option value="newest">Спочатку нові</option>
                        <option value="oldest">Спочатку старі</option>
                        <option value="highest">Найвищий ризик</option>
                        <option value="lowest">Найнижчий ризик</option>
                    </select>
                </div>

                <button
                    type="button"
                    className="history-reset-button"
                    onClick={() => {
                        setSearchQuery("");
                        setStatusFilter("all");
                        setSortOrder("newest");
                    }}
                    disabled={
                        !searchQuery &&
                        statusFilter === "all" &&
                        sortOrder === "newest"
                    }
                >
                    Скинути фільтри
                </button>
            </div>


            <p className="history-results-count">
                Знайдено сканувань: {filteredScans.length} із {scans.length}
            </p>

            {loading && <p>Завантаження історії...</p>}

            {error && (
                <p className="history-error">{error}</p>
            )}

            {!loading && !error && scans.length === 0 && (
                <p className="empty-message">
                    Історія сканувань поки порожня.
                </p>
            )}

            {!loading && !error && scans.length > 0 && filteredScans.length > 0 && (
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
                            {paginatedScans.map((scan, index) => (
                                <tr key={scan.id}>
                                    <td>{startIndex + index + 1}</td>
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
            {filteredScans.length > itemsPerPage && (
                <div className="history-pagination">

                    <button
                        type="button"
                        onClick={() => setCurrentPage(prev => prev - 1)}
                        disabled={currentPage === 1}
                    >
                        ← Попередня
                    </button>

                    <span>
                        Сторінка {currentPage} із {totalPages}
                    </span>

                    <button
                        type="button"
                        onClick={() => setCurrentPage(prev => prev + 1)}
                        disabled={currentPage === totalPages}
                    >
                        Наступна →
                    </button>

                </div>
            )}
            {!loading &&
                !error &&
                scans.length > 0 &&
                filteredScans.length === 0 && (
                    <p className="empty-message">
                        За заданими параметрами сканувань не знайдено.
                    </p>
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
                            Деталі сканування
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

                    {/* AI Page Content Analysis */}
                    {(() => {
                        const pageContent =
                            selectedScan.scan.pageContentInfo ??
                            selectedScan.scan.page_content_info;

                        const severityLabels = {
                            critical: "Критичний",
                            high: "Високий",
                            medium: "Середній",
                            low: "Низький"
                        };

                        return (
                            <div className="history-analysis-panel">
                                <h3>AI Page Content Analysis</h3>

                                <p>Аналіз HTML-вмісту сторінки за допомогою Gemini</p>

                                {!pageContent ? (
                                    <p className="empty-message">
                                        Результати AI-аналізу для цього сканування відсутні.
                                    </p>
                                ) : pageContent.status !== "completed" ? (
                                    <div>
                                        <strong style={{ color: "#f59e0b" }}>
                                            AI-аналіз не завершено
                                        </strong>
                                        <p>
                                            {pageContent.error ||
                                                "Не вдалося отримати результат AI-аналізу."}
                                        </p>
                                    </div>
                                ) : (
                                    <>
                                        <div className="history-detail-row">
                                            <strong>Оцінка AI-ризику:</strong>
                                            <strong>
                                                {pageContent.riskScore}/100
                                            </strong>
                                        </div>

                                        <div className="history-detail-row">
                                            <strong>Рівень ризику:</strong>
                                            <strong>
                                                {pageContent.riskLevel}
                                            </strong>
                                        </div>

                                        {pageContent.model && (
                                            <p>
                                                <strong>Модель:</strong>{" "}
                                                {pageContent.model}
                                            </p>
                                        )}

                                        <h4>Висновок AI-аналізу</h4>

                                        <p>
                                            {pageContent.summary ||
                                                "Висновок відсутній."}
                                        </p>

                                        <h4>Виявлені AI-ознаки</h4>

                                        {!Array.isArray(pageContent.indicators) ||
                                            pageContent.indicators.length === 0 ? (
                                            <p>
                                                Підозрілих ознак не виявлено.
                                            </p>
                                        ) : (
                                            <ul className="history-feature-list">
                                                {pageContent.indicators.map(
                                                    (indicator, index) => (
                                                        <li key={index}>
                                                            <strong>
                                                                {indicator.title}
                                                            </strong>

                                                            <span>
                                                                {" "}
                                                                —{" "}
                                                                {severityLabels[
                                                                    indicator.severity
                                                                ] || indicator.severity}
                                                            </span>

                                                            <p>
                                                                {indicator.description}
                                                            </p>
                                                        </li>
                                                    )
                                                )}
                                            </ul>
                                        )}
                                    </>
                                )}
                            </div>
                        );
                    })()}

                    <h3>Виявлені технічні ознаки</h3>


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
