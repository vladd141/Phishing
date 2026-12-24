
import ScanHistory from "../components/ScanHistory";
import { useState } from "react";
import { ChevronDown } from "lucide-react";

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

// Колір статусу ризику.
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

// Переклад статусу SSL.
function getSslStatus(ssl) {
    if (!ssl) return "Інформація недоступна";

    const statuses = {
        valid: "Сертифікат дійсний",
        invalid: "Сертифікат недійсний",
        not_applicable: "Не застосовується (HTTP)",
        error: "Помилка перевірки",
        unavailable: "Перевірка недоступна"
    };

    if (statuses[ssl.status]) {
        return statuses[ssl.status];
    }

    if (ssl.valid === true) return "Сертифікат дійсний";
    if (ssl.valid === false) return "Сертифікат недійсний";

    return "Невідомий статус";
}

// Колір статусу SSL.
function getSslColor(ssl) {
    if (!ssl) return "#94a3b8";

    if (ssl.status === "valid" || ssl.valid === true) {
        return "#22c55e";
    }

    if (ssl.status === "invalid") {
        return "#ef4444";
    }

    return "#f59e0b";
}

// Переклад статусу домену.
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

// Переклад статусу перенаправлень.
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

// Колір статусу перенаправлень.
function getRedirectColor(redirect) {
    if (!redirect) return "#94a3b8";

    if (redirect.status === "completed") {
        return redirect.domainChanged ? "#f59e0b" : "#22c55e";
    }

    return "#f59e0b";
}
// Формує правильну форму слова залежно від числа.
function getPluralForm(number, forms) {
    const mod10 = number % 10;
    const mod100 = number % 100;

    if (mod10 === 1 && mod100 !== 11) {
        return forms[0];
    }

    if (
        mod10 >= 2 &&
        mod10 <= 4 &&
        (mod100 < 12 || mod100 > 14)
    ) {
        return forms[1];
    }

    return forms[2];
}

// Форматує дату для відображення.
function formatDate(dateValue) {
    if (!dateValue) return null;

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    return new Intl.DateTimeFormat("uk-UA", {
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(date);
}

// Перетворює вік домену на зрозумілий формат.
function formatDomainAge(ageDays) {
    const days = Number(ageDays);

    if (!Number.isFinite(days) || days < 0) {
        return null;
    }

    const years = Math.floor(days / 365.25);

    let months = Math.floor(
        (days - years * 365.25) / 30.4375
    );

    if (months >= 12) {
        months = 0;
    }

    if (years > 0) {
        const yearText = `${years} ${getPluralForm(
            years,
            ["рік", "роки", "років"]
        )}`;

        if (months > 0) {
            return `${yearText} ${months} ${getPluralForm(
                months,
                ["місяць", "місяці", "місяців"]
            )}`;
        }

        return yearText;
    }

    if (months > 0) {
        return `${months} ${getPluralForm(
            months,
            ["місяць", "місяці", "місяців"]
        )}`;
    }

    return `${days} ${getPluralForm(
        days,
        ["день", "дні", "днів"]
    )}`;
}

// Формує зрозуміле повідомлення про строк дії SSL.
function formatSslDaysRemaining(value) {
    const days = Number(value);

    if (!Number.isFinite(days)) {
        return null;
    }

    if (days > 0) {
        return `Залишилося до завершення: ${days} ${getPluralForm(
            days,
            ["день", "дні", "днів"]
        )}`;
    }

    if (days === 0) {
        return "Термін дії сертифіката завершується сьогодні";
    }

    const expiredDays = Math.abs(days);

    return `Термін дії минув ${expiredDays} ${getPluralForm(
        expiredDays,
        ["день", "дні", "днів"]
    )} тому`;
}

// Переклад типів підміни домену.
function getSpoofingMatchType(matchType) {
    const types = {
        homoglyph: "Підміна схожими Unicode-символами",
        lookalike_character: "Використання візуально схожих символів",
        different_tld: "Назва бренду з іншим доменним розширенням",
        typosquatting: "Зміна написання назви бренду",
        brand_in_domain: "Назву бренду знайдено в домені"
    };

    return types[matchType] || "Виявлено схожість домену";
}

// Компонент факторів ризику.
function RiskScoreBreakdown({ breakdown }) {
    if (!breakdown || !Array.isArray(breakdown.items)) {
        return null;
    }

    const riskyItems = breakdown.items.filter(
        item => Number(item.points) > 0
    );

    return (
        <div className="score-breakdown-panel">

            <div className="score-breakdown-heading">
                <div>
                    <span className="eyebrow">RISK ANALYSIS</span>
                    <h3>Виявлені фактори ризику</h3>
                </div>

                <span className="score-details-label">
                    SCORE DETAILS
                </span>
            </div>

            {riskyItems.length > 0 ? (
                <div className="score-breakdown-list">

                    {riskyItems.map((item, index) => (
                        <div
                            className="score-breakdown-item"
                            key={`${item.name}-${index}`}
                        >
                            <div className="score-breakdown-icon">
                                !
                            </div>

                            <div className="score-breakdown-info">
                                <strong>{item.name}</strong>
                                <p>{item.description}</p>
                            </div>

                            <span className="score-points">
                                +{item.points}
                            </span>
                        </div>
                    ))}

                </div>
            ) : (
                <div className="score-breakdown-empty">
                    <p>Додаткових факторів ризику не виявлено</p>
                </div>
            )}

            <div className="score-breakdown-footer">
                <span>Загальна оцінка ризику</span>

                <strong>
                    {breakdown.finalScore ?? "-"}/100
                </strong>
            </div>

        </div>
    );
}
// Визначає колір оцінки AI-ризику.
function getPageContentRiskColor(score) {
    if (score === null || score === undefined) {
        return "#94a3b8";
    }

    if (score >= 70) return "#ef4444";
    if (score >= 30) return "#f59e0b";

    return "#22c55e";
}

// Перекладає рівень критичності індикатора.
function getIndicatorSeverity(severity) {
    const severities = {
        critical: "Критичний",
        high: "Високий",
        medium: "Середній",
        low: "Низький"
    };

    return severities[severity] || "Не визначено";
}

// Визначає колір критичності індикатора.
function getIndicatorSeverityColor(severity) {
    const colors = {
        critical: "#ef4444",
        high: "#f97316",
        medium: "#f59e0b",
        low: "#22c55e"
    };

    return colors[severity] || "#94a3b8";
}

// AI-аналіз вмісту HTML-сторінки.

function PageContentAnalysis({ pageContent }) {
    const [expanded, setExpanded] = useState(false);

    if (!pageContent) {
        return null;
    }

    const indicators = Array.isArray(pageContent.indicators)
        ? pageContent.indicators
        : [];

    const isCompleted = pageContent.status === "completed";

    const riskScore = Number(pageContent.riskScore);

    const hasRiskScore =
        isCompleted &&
        pageContent.riskScore !== null &&
        pageContent.riskScore !== undefined &&
        Number.isFinite(riskScore) &&
        riskScore >= 0 &&
        riskScore <= 100;

    const riskColor = getPageContentRiskColor(
        hasRiskScore ? riskScore : null
    );

    return (
        <div className="page-content-panel">

            {/* Заголовок */}
            <div className="analysis-panel-heading">
                <div>
                    <h3>AI Page Content Analysis</h3>
                    <p className="page-content-subtitle">
                        Аналіз вмісту HTML за допомогою Gemini
                    </p>
                </div>

                <span>AI CONTENT CHECK</span>
            </div>

            {!isCompleted ? (
                <div className="page-content-unavailable">
                    <strong>
                        Аналіз вмісту сторінки недоступний
                    </strong>

                    <p>
                        {pageContent.error ||
                            "Не вдалося виконати AI-аналіз цієї сторінки."}
                    </p>
                </div>
            ) : (
                <>
                    {/* Основна оцінка */}
                    {hasRiskScore ? (
                        <div className="page-content-score">

                            <div className="page-content-score-top">
                                <div>
                                    <span>Оцінка AI-ризику</span>

                                    <strong style={{ color: riskColor }}>
                                        {riskScore}
                                        <small>/100</small>
                                    </strong>
                                </div>

                                <div
                                    className="page-content-risk-level"
                                    style={{
                                        color: riskColor,
                                        borderColor: riskColor
                                    }}
                                >
                                    {pageContent.riskLevel ||
                                        "Рівень не визначено"}
                                </div>
                            </div>

                            <div className="page-content-progress">
                                <div
                                    style={{
                                        width: `${riskScore}%`,
                                        background: riskColor
                                    }}
                                />
                            </div>

                        </div>
                    ) : (
                        <div className="page-content-unavailable">
                            <strong>
                                Оцінку ризику не отримано
                            </strong>

                            <p>
                                Gemini не повернув коректну оцінку сторінки.
                            </p>
                        </div>
                    )}

                    {/* Висновок завжди видимий */}
                    {pageContent.summary && (
                        <div className="page-content-summary">
                            <h4>Висновок AI-аналізу</h4>
                            <p>{pageContent.summary}</p>
                        </div>
                    )}

                    {/* Додаткова інформація */}
                    {hasRiskScore && (
                        <>
                            {expanded && (
                                <div className="page-content-details">

                                    {/* Виявлені ознаки */}
                                    <div className="page-content-indicators">

                                        <div className="page-content-indicators-heading">
                                            <h4>Виявлені ознаки</h4>
                                            <span>{indicators.length}</span>
                                        </div>

                                        {indicators.length > 0 ? (
                                            indicators.map((indicator, index) => (
                                                <div
                                                    className="page-content-indicator"
                                                    key={`${indicator.title}-${index}`}
                                                >
                                                    <div className="page-content-indicator-top">
                                                        <strong>
                                                            {indicator.title}
                                                        </strong>

                                                        <span
                                                            style={{
                                                                color: getIndicatorSeverityColor(
                                                                    indicator.severity
                                                                )
                                                            }}
                                                        >
                                                            {getIndicatorSeverity(
                                                                indicator.severity
                                                            )}
                                                        </span>
                                                    </div>

                                                    <p>{indicator.description}</p>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="page-content-empty">
                                                Ознак фішингу не виявлено.
                                            </div>
                                        )}

                                    </div>

                                    {/* Технічна інформація AI-аналізу */}
                                    <div className="page-content-metadata">

                                        {pageContent.model && (
                                            <div>
                                                <span>Модель AI</span>
                                                <strong>{pageContent.model}</strong>
                                            </div>
                                        )}

                                        {pageContent.finalUrl && (
                                            <div>
                                                <span>Кінцева адреса</span>
                                                <strong>{pageContent.finalUrl}</strong>
                                            </div>
                                        )}

                                        {pageContent.htmlSize !== undefined && (
                                            <div>
                                                <span>Розмір HTML</span>
                                                <strong>
                                                    {Number(pageContent.htmlSize).toLocaleString("uk-UA")} байт
                                                </strong>
                                            </div>
                                        )}

                                        {pageContent.duration !== undefined && (
                                            <div>
                                                <span>Тривалість аналізу</span>
                                                <strong>{pageContent.duration} мс</strong>
                                            </div>
                                        )}

                                        {pageContent.redirectCount !== undefined && (
                                            <div>
                                                <span>Перенаправлення</span>
                                                <strong>{pageContent.redirectCount}</strong>
                                            </div>
                                        )}

                                    </div>

                                    <p className="page-content-disclaimer">
                                        AI-оцінка є окремим аналітичним показником
                                        і не змінює технічну оцінку URL-адреси.
                                    </p>

                                </div>
                            )}

                            {/* Кнопка розгортання */}
                            <div className="page-content-toggle-wrapper">
                                <button
                                    className="page-content-toggle"
                                    onClick={() => setExpanded(!expanded)}
                                >
                                    {expanded ? "Згорнути" : "Розгорнути"}

                                    <ChevronDown
                                        size={16}
                                        className={expanded ? "rotated" : ""}
                                    />
                                </button>
                            </div>
                        </>
                    )}
                </>
            )}

        </div>
    );
}


// Компонент аналізу перенаправлень.
function RedirectAnalysis({ redirect }) {
    if (!redirect) {
        return (
            <div className="redirect-panel">
                <div className="analysis-panel-heading">
                    <h3>Redirect Analysis</h3>
                    <span>REDIRECT CHECK</span>
                </div>

                <strong className="analysis-value">
                    Інформація про редиректи недоступна
                </strong>
            </div>
        );
    }

    const redirects = Array.isArray(redirect.redirects)
        ? redirect.redirects
        : [];

    return (
        <div className="redirect-panel">

            <div className="analysis-panel-heading">
                <h3>Redirect Analysis</h3>
                <span>REDIRECT CHECK</span>
            </div>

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
                <p className="analysis-note">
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
                    У ланцюжку перенаправлень виявлено перехід
                    на інший основний домен
                </p>
            )}

            {redirect.error && (
                <p className="analysis-note redirect-error">
                    {redirect.error}
                </p>
            )}

        </div>
    );
}

// Головна сторінка.
function Dashboard({
    url,
    setUrl,
    result,
    loading,
    error,
    handleScan,
    historyKey,
    handleHistoryCleared,
    onNavigateHistory
}) {
    return (
        <div className="dashboard">

            <section className="welcome-section">
                <div>
                    <span className="eyebrow">
                        WEB SECURITY ANALYSIS
                    </span>

                    <h1>
                        Phishing <span>Detector</span>
                    </h1>

                    <p>
                        Перевіряй підозрілі посилання,
                        аналізуй домени та виявляй
                        потенційні загрози.
                    </p>
                </div>
            </section>

            <section className="scan-card">

                <div className="scan-card-heading">

                    <div>
                        <h2>Перевірка посилання</h2>
                    </div>
                </div>

                {loading && (
                    <div className="scan-loading">
                        <div className="scan-spinner"></div>

                        <div>
                            <strong>
                                Виконується аналіз посилання...
                            </strong>

                            <p>
                                Перевіряємо домен, SSL-сертифікат,
                                перенаправлення та ознаки фішингу.
                            </p>

                            <span>
                                Будь ласка, зачекайте. Це може зайняти деякий час.
                            </span>
                        </div>
                    </div>
                )}


                <div className="scan-input-wrapper">
                    <label
                        htmlFor="scan-url"
                        className="visually-hidden"
                    >
                        Посилання для перевірки
                    </label>

                    <input
                        id="scan-url"
                        type="text"
                        value={url}
                        onChange={event => setUrl(event.target.value)}
                        onKeyDown={event => {
                            if (event.key === "Enter" && !loading) {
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
                        {loading ? "Перевірка..." : "Перевірити"}

                    </button>
                </div>

                {error && (
                    <div className="error-message">
                        {error}
                    </div>
                )}

            </section>

            {result && (
                <section className="result-section">

                    <div className="section-heading">
                        <div>
                            <span className="eyebrow">SCAN RESULTS</span>
                            <h2>Результати аналізу</h2>
                        </div>
                    </div>

                    {result.riskScore !== null &&
                        result.riskScore !== undefined ? (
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
                                        width: `${Math.min(
                                            Math.max(result.riskScore, 0),
                                            100
                                        )}%`,
                                        background: getStatusColor(result.status)
                                    }}
                                />
                            </div>

                            <strong
                                style={{
                                    color: getStatusColor(result.status)
                                }}
                            >
                                {getStatusText(result.status)}
                            </strong>

                        </div>
                    ) : (
                        <div className="unknown-result">
                            <strong>
                                {result.status === "invalid"
                                    ? "Не вдалося знайти домен через DNS"
                                    : "Аналіз неповний — недостатньо даних для оцінки"}
                            </strong>
                            <p>
                                {result.dns?.error ||
                                    "Не вдалося отримати достатньо інформації для визначення рівня ризику."}
                            </p>
                        </div>
                    )}

                    <RiskScoreBreakdown
                        breakdown={result.scoreBreakdown}
                    />
                    <PageContentAnalysis
                        pageContent={result.pageContent}
                    />

                    {/* SSL Analysis */}
                    <div className="analysis-panel">

                        <div className="analysis-panel-heading">
                            <h3>SSL Certificate Analysis</h3>
                            <span>SSL CHECK</span>
                        </div>

                        <strong
                            className="analysis-value"
                            style={{ color: getSslColor(result.ssl) }}
                        >
                            {getSslStatus(result.ssl)}
                        </strong>

                        {result.ssl && (
                            <>

                                {result.ssl.issuer && (
                                    <p>
                                        Видавець: {result.ssl.issuer}
                                    </p>
                                )}

                                {result.ssl.validTo && (
                                    <p>
                                        Сертифікат дійсний до:{" "}
                                        {formatDate(result.ssl.validTo) ||
                                            result.ssl.validTo}
                                    </p>
                                )}

                                {result.ssl.daysRemaining !== undefined &&
                                    result.ssl.daysRemaining !== null && (
                                        <p>
                                            {formatSslDaysRemaining(
                                                result.ssl.daysRemaining
                                            )}
                                        </p>
                                    )}

                                {Array.isArray(result.ssl.reasons) &&
                                    result.ssl.reasons.length > 0 && (
                                        <p className="analysis-note">
                                            {result.ssl.reasons.join(". ")}
                                        </p>
                                    )}

                                {result.ssl.error && (
                                    <p className="analysis-note">
                                        {result.ssl.error}
                                    </p>
                                )}

                            </>
                        )}

                    </div>

                    {/* Domain Analysis */}
                    <div className="analysis-panel">

                        <div className="analysis-panel-heading">
                            <h3>Domain Analysis</h3>
                            <span>DOMAIN CHECK</span>
                        </div>

                        <strong
                            className="analysis-value"
                            style={{
                                color: result.domain?.status === "checked"
                                    ? "#22c55e"
                                    : "#f59e0b"
                            }}
                        >
                            {getDomainStatus(result.domain)}
                        </strong>

                        {result.domain && (
                            <>

                                {result.domain.domain && (
                                    <p>
                                        Домен: {result.domain.domain}
                                    </p>
                                )}

                                {result.domain.ageDays !== undefined &&
                                    result.domain.ageDays !== null && (
                                        <p>
                                            Вік домену:{" "}
                                            {formatDomainAge(result.domain.ageDays)}
                                        </p>
                                    )}

                                {(result.domain.registeredAt ||
                                    result.domain.registrationDate) && (
                                        <p>
                                            Дата реєстрації:{" "}
                                            {formatDate(
                                                result.domain.registeredAt ||
                                                result.domain.registrationDate
                                            ) ||
                                                result.domain.registeredAt ||
                                                result.domain.registrationDate}
                                        </p>
                                    )}

                                {result.domain.registrar && (
                                    <p>
                                        Реєстратор: {result.domain.registrar}
                                    </p>
                                )}

                                {result.domain.reason && (
                                    <p className="analysis-note">
                                        {result.domain.reason}
                                    </p>
                                )}

                                {result.domain.error && (
                                    <p className="analysis-note">
                                        {result.domain.error}
                                    </p>
                                )}

                            </>
                        )}

                    </div>

                    {/* Domain Spoofing Analysis */}
                    <div className="analysis-panel">

                        <div className="analysis-panel-heading">
                            <h3>Domain Spoofing Analysis</h3>
                            <span>SPOOFING CHECK</span>
                        </div>

                        <strong
                            className="analysis-value"
                            style={{
                                color: result.spoofing?.detected
                                    ? "#ef4444"
                                    : result.spoofing?.status === "checked"
                                        ? "#22c55e"
                                        : "#f59e0b"
                            }}
                        >
                            {result.spoofing?.detected
                                ? "Виявлено можливу підміну домену"
                                : result.spoofing?.status === "checked"
                                    ? "Підозрілої схожості не виявлено"
                                    : "Перевірка недоступна"}
                        </strong>

                        {result.spoofing && (
                            <>
                                {result.spoofing.hostname && (
                                    <p>
                                        Перевірений домен: {result.spoofing.hostname}
                                    </p>
                                )}

                                {result.spoofing.detected &&
                                    result.spoofing.matchedBrand && (
                                        <p>
                                            Ймовірно імітує бренд: {" "}
                                            <strong>
                                                {result.spoofing.matchedBrand}
                                            </strong>
                                        </p>
                                    )}

                                {result.spoofing.detected &&
                                    typeof result.spoofing.similarity === "number" && (
                                        <p>
                                            Текстова схожість із брендом: {" "}
                                            <strong>
                                                {result.spoofing.similarity}%
                                            </strong>
                                        </p>
                                    )}

                                {result.spoofing.matchType && (
                                    <p>
                                        Тип виявленої схожості: {" "}
                                        {getSpoofingMatchType(
                                            result.spoofing.matchType
                                        )}
                                    </p>
                                )}

                                {result.spoofing.reason && (
                                    <p className="analysis-note">
                                        {result.spoofing.reason}
                                    </p>
                                )}

                                {result.spoofing.detected && (
                                    <p className="analysis-note">
                                        Схожість із відомим брендом може бути
                                        ознакою його імітації, але сама по собі
                                        не підтверджує фішинг.
                                    </p>
                                )}

                                {result.spoofing.error && (
                                    <p className="analysis-note">
                                        {result.spoofing.error}
                                    </p>
                                )}
                            </>
                        )}

                    </div>

                    <RedirectAnalysis redirect={result.redirect} />

                </section>
            )}

            {/* Останні сканування */}
            <section className="history-section">

                <div className="section-heading">

                    <div>
                        <span className="eyebrow">ACTIVITY</span>
                        <h2>Останні сканування</h2>
                    </div>

                    <button
                        className="text-button"
                        onClick={onNavigateHistory}
                    >
                        Уся історія
                    </button>

                </div>

                <div className="history-card">
                    <ScanHistory
                        key={historyKey}
                        onHistoryCleared={handleHistoryCleared}
                    />
                </div>

            </section>

        </div>
    );
}

export default Dashboard;
