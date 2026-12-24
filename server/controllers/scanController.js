const analyzeUrl = require("../services/urlAnalyzer");
const checkSslCertificate = require("../services/sslChecker");
const pool = require("../config/db");
const checkDomainAge = require("../services/domainChecker");
const checkRedirects = require("../services/redirectChecker");
const checkDomainSpoofing = require("../services/domainSpoofingChecker");
const validateDomain = require("../services/domainValidator");
const { fetchPageContent } = require("../services/pageContentChecker");
const { parseHtml } = require("../services/htmlParser");
const { analyzePageContent } = require("../services/geminiService");

async function scanUrl(req, res) {
    let client;
    let transactionStarted = false;

    try {
        const { url } = req.body;

        // 1. Перевіряємо, чи передано URL.
        if (!url || typeof url !== "string") {
            return res.status(400).json({
                message: "Необхідно вказати URL"
            });
        }

        const normalizedUrl = url.trim();

        // 2. Перевіряємо формат URL.
        let parsedUrl;

        try {
            parsedUrl = new URL(normalizedUrl);
        } catch {
            return res.status(400).json({
                message: "Некоректний формат URL"
            });
        }

        // 3. Дозволяємо тільки HTTP та HTTPS.
        if (
            parsedUrl.protocol !== "http:" &&
            parsedUrl.protocol !== "https:"
        ) {
            return res.status(400).json({
                message: "Дозволені тільки HTTP та HTTPS посилання"
            });
        }

        // 4. Забороняємо URL з логіном або паролем.
        if (parsedUrl.username || parsedUrl.password) {
            return res.status(400).json({
                message: "URL не повинен містити облікові дані"
            });
        }

        
        // 5. Перевіряємо, чи існує домен через DNS.
        const dnsInfo = await validateDomain(parsedUrl.hostname);

        console.log("========== DNS CHECK ==========");
        console.log(JSON.stringify(dnsInfo, null, 2));

        // 6. Виконуємо базовий аналіз URL.
        const analyzedResult = analyzeUrl(normalizedUrl);

        let sslInfo;
        let domainInfo;
        let redirectInfo;

        // 7. Якщо домен існує, запускаємо інші перевірки.
        if (dnsInfo.status === "valid") {
            sslInfo = await checkSslCertificate(parsedUrl);

            domainInfo = await checkDomainAge(normalizedUrl);

            redirectInfo = await checkRedirects(parsedUrl);
        } else {
            // Якщо DNS не підтвердив домен,
            // не запускаємо мережеві перевірки.
            sslInfo = {
                status: "unavailable",
                valid: null,
                error: dnsInfo.error
            };

            domainInfo = {
                status: "unavailable",
                error: dnsInfo.error
            };

            redirectInfo = {
                checked: false,
                status: "unavailable",
                originalUrl: normalizedUrl,
                finalUrl: null,
                redirectCount: 0,
                redirects: [],
                domainChanged: false,
                error: dnsInfo.error
            };
        }

        // 8. Перевірка підміни домену.
        const spoofingInfo = checkDomainSpoofing(parsedUrl);
        // 9. Незалежний аналіз HTML-вмісту сторінки через Gemini.

let pageContentInfo = {
    status: "unavailable",
    riskScore: null,
    riskLevel: null,
    summary: null,
    indicators: [],
    error: null
};

if (dnsInfo.status === "valid") {
    try {
        console.log("========== PAGE CONTENT ANALYSIS ==========");

        // Завантажуємо HTML сторінки.
        const pageResponse = await fetchPageContent(normalizedUrl);

        if (pageResponse.status !== "completed") {
            throw new Error(
                pageResponse.error || "Не вдалося завантажити HTML"
            );
        }

        // Витягуємо структуровані дані з HTML.
        const pageData = parseHtml(
            pageResponse.html,
            pageResponse.finalUrl
        );

        // Аналізуємо дані за допомогою Gemini.
        pageContentInfo = await analyzePageContent(pageData);
        
        // Додаємо технічну інформацію про завантаження.
        pageContentInfo.finalUrl = pageResponse.finalUrl;
        pageContentInfo.redirectCount = pageResponse.redirectCount;
        pageContentInfo.htmlSize = pageResponse.htmlSize;
        pageContentInfo.duration = pageResponse.duration;

    } catch (error) {
        console.error(
            "Page content analysis failed:",
            error.message
        );

        pageContentInfo = {
            status: "failed",
            riskScore: null,
            riskLevel: null,
            summary: null,
            indicators: [],
            error: error.message
        };
    }
}

console.log("========== GEMINI RESULT ==========");
console.log(JSON.stringify(pageContentInfo, null, 2));
        console.log("========== SSL CHECK ==========");
        console.log(JSON.stringify(sslInfo, null, 2));

        console.log("========== DOMAIN CHECK ==========");
        console.log(JSON.stringify(domainInfo, null, 2));

        console.log("========== REDIRECT CHECK ==========");
        console.log(JSON.stringify(redirectInfo, null, 2));

        console.log("========== DOMAIN SPOOFING CHECK ==========");
        console.log(JSON.stringify(spoofingInfo, null, 2));

        
                
// 9. Формуємо додаткові ознаки та обмежуємо бали кожного модуля.
const additionalFeatures = [];

// SSL Analysis — максимум 10 балів
if (sslInfo.status === "invalid") {
    additionalFeatures.push({
        feature: "Invalid SSL certificate",
        category: "SSL Analysis",
        detected: true,
        riskPoints: 10,
        description:
            "Виявлено проблему із SSL-сертифікатом: " +
            (sslInfo.reasons || []).join("; ")
    });
}

// Domain Age Analysis — максимум 10 балів
if (
    domainInfo.status === "checked" &&
    Number(domainInfo.riskPoints) > 0
) {
    const domainAgePoints = Math.min(
        Math.max(Number(domainInfo.riskPoints) || 0, 0),
        10
    );

    if (domainAgePoints > 0) {
        additionalFeatures.push({
            feature: "Newly registered domain",
            category: "Domain Age",
            detected: true,
            riskPoints: domainAgePoints,
            description:
                `Домен ${domainInfo.domain} зареєстрований ` +
                `${domainInfo.ageDays} днів тому`
        });
    }
}

// Redirect Analysis — максимум 10 балів
if (
    redirectInfo.status === "completed" &&
    redirectInfo.domainChanged
) {
    additionalFeatures.push({
        feature: "Cross-domain redirect",
        category: "Redirect Analysis",
        detected: true,
        riskPoints: 10,
        description:
            `Виявлено перенаправлення на інший основний домен. ` +
            `Кількість перенаправлень: ${redirectInfo.redirectCount}. ` +
            `Кінцева адреса: ${redirectInfo.finalUrl}`
    });
}

// Domain Spoofing Analysis — максимум 20 балів
    if (
    spoofingInfo.status === "checked" &&
    spoofingInfo.detected
    ) {
    const spoofingPoints = Math.min(
        Math.max(Number(spoofingInfo.riskPoints) || 0, 0),
        20
    );

    if (spoofingPoints > 0) {
        additionalFeatures.push({
            feature: "Domain Spoofing",
            category: "Domain Spoofing",
            detected: true,
            riskPoints: spoofingPoints,
            description:
                `${spoofingInfo.reason}. ` +
                `Виявлено схожість із брендом: ${spoofingInfo.matchedBrand}. ` +
                `Перевірений домен: ${spoofingInfo.registeredDomain}`
        });
    }
}

// 10. Об'єднуємо всі виявлені ознаки.
    const allFeatures = [
    ...analyzedResult.features,
    ...additionalFeatures
];

// 11. Розраховуємо загальний Risk Score.

// URL Analysis — максимум 50 балів.
    const baseRisk = Math.min(
    Math.max(Number(analyzedResult.riskScore) || 0, 0),
    50
);

// Додаткові модулі вже мають власні обмеження.
    const additionalRisk = additionalFeatures.reduce(
    (total, feature) =>
        total + (Number(feature.riskPoints) || 0),
    0
);

        const calculatedRisk = Math.min(
            baseRisk + additionalRisk,
            100
);

        // 12. Перевіряємо кількість успішних перевірок.
        const completedChecks = [
            sslInfo.status === "valid" ||
            sslInfo.status === "invalid",

            domainInfo.status === "checked",

            redirectInfo.status === "completed"
        ].filter(Boolean).length;

        // 13. Визначаємо статус і загальну оцінку.
        let status;
        let riskScore;

        if (dnsInfo.status === "invalid") {
            status = "invalid";
            riskScore = null;

        } else if (
            dnsInfo.status === "unknown" ||
            (completedChecks === 0 && !spoofingInfo.detected)
        ) {
            status = "unknown";
            riskScore = null;

        } else {
            riskScore = calculatedRisk;

            if (riskScore >= 70) {
                status = "dangerous";
            } else if (riskScore >= 25) {
                status = "suspicious";
            } else {
                status = "safe";
            }
        }
        
const scoreBreakdown = {
    finalScore: riskScore,

    categories: {
        urlAnalysis: {
            name: "URL Analysis",
            score: baseRisk,
            maxScore: 50
        },
        domainSpoofing: {
            name: "Domain Spoofing",
            score: additionalFeatures
                .filter(f => f.category === "Domain Spoofing")
                .reduce((sum, f) => sum + f.riskPoints, 0),
            maxScore: 20
        },
        domainAge: {
            name: "Domain Age",
            score: additionalFeatures
                .filter(f => f.category === "Domain Age")
                .reduce((sum, f) => sum + f.riskPoints, 0),
            maxScore: 10
        },
        redirectAnalysis: {
            name: "Redirect Analysis",
            score: additionalFeatures
                .filter(f => f.category === "Redirect Analysis")
                .reduce((sum, f) => sum + f.riskPoints, 0),
            maxScore: 10
        },
        sslAnalysis: {
            name: "SSL Analysis",
            score: additionalFeatures
                .filter(f => f.category === "SSL Analysis")
                .reduce((sum, f) => sum + f.riskPoints, 0),
            maxScore: 10
        }
    },

    items: [
        ...analyzedResult.features.map(feature => ({
            name: feature.feature,
            category: "URL Analysis",
            points: Number(feature.riskPoints) || 0,
            description: feature.description
        })),

        ...additionalFeatures.map(feature => ({
            name: feature.feature,
            category: feature.category,
            points: Number(feature.riskPoints) || 0,
            description: feature.description
        }))
    ].filter(item => item.points > 0)
};

        // 15. Формуємо загальний результат.
        const result = {
            ...analyzedResult,

            riskScore,
            status,
            scoreBreakdown,

            dns: dnsInfo,
            ssl: sslInfo,
            domain: domainInfo,
            redirect: redirectInfo,
            spoofing: spoofingInfo,
            pageContent: pageContentInfo,

            features: allFeatures
        };


        // 14. Підключаємося до PostgreSQL.
        client = await pool.connect();

        // 15. Починаємо транзакцію.
        await client.query("BEGIN");
        transactionStarted = true;

        // 16. Зберігаємо результат сканування.
       const scanQuery = `
    INSERT INTO scans
    (
        user_id,
        url,
        risk_score,
        status,
        ssl_info,
        domain_info,
        redirect_info,
        spoofing_info,
        page_content_info
    )
    VALUES (
        $1,
        $2,
        $3,
        $4,
        $5::jsonb,
        $6::jsonb,
        $7::jsonb,
        $8::jsonb,
        $9::jsonb
    )
    RETURNING id
`;

        const scanResponse = await client.query(scanQuery, [
            req.user.userId,
            result.url,
            result.riskScore,
            result.status,
            JSON.stringify(result.ssl),
            JSON.stringify(result.domain),
            JSON.stringify(result.redirect),
            JSON.stringify(result.spoofing),
            JSON.stringify(result.pageContent)
]);

        const scanId = scanResponse.rows[0].id;

        // 17. Зберігаємо виявлені ознаки.
        const detailQuery = `
            INSERT INTO scan_details
            (scan_id, feature, detected, risk_points, description)
            VALUES ($1, $2, $3, $4, $5)
        `;

        for (const feature of result.features) {
            await client.query(detailQuery, [
                scanId,
                feature.feature,
                feature.detected,
                feature.riskPoints,
                feature.description
            ]);
        }

        // 18. Підтверджуємо транзакцію.
        await client.query("COMMIT");
        transactionStarted = false;

        // 19. Повертаємо результат.
        res.status(201).json({
            message: "Аналіз URL успішно завершено та збережено",
            scanId,
            result
        });

    } catch (error) {
        console.error("========== SCAN ERROR ==========");
        console.error("Message:", error.message);
        console.error("Code:", error.code);
        console.error("Detail:", error.detail);
        console.error("Stack:", error.stack);

        if (client && transactionStarted) {
            try {
                await client.query("ROLLBACK");
                console.log("Transaction rolled back");
            } catch (rollbackError) {
                console.error(
                    "Rollback error:",
                    rollbackError.message
                );
            }
        }

        res.status(500).json({
            message: "Помилка під час аналізу або збереження URL"
        });

    } finally {
        if (client) {
            client.release();
        }
    }
}

// Отримання історії сканувань
async function getScans(req, res) {
    try {
        const query = `
            SELECT id, url, risk_score, status, created_at
            FROM scans
            WHERE user_id = $1
            ORDER BY created_at DESC
        `;

        const result = await pool.query(query, [
            req.user.userId
        ]);

        res.status(200).json({
            message: "Історію сканувань успішно отримано",
            scans: result.rows
        });

    } catch (error) {
        console.error("Get scans error:", error);

        res.status(500).json({
            message: "Помилка під час отримання історії сканувань"
        });
    }
}

async function getScanDetails(req, res) {
    try {
        // Отримуємо ID сканування з URL
        const { id } = req.params;

        // Перевіряємо, чи ID є коректним числом
        if (!/^\d+$/.test(id) || Number(id) < 1) {
            return res.status(400).json({
                message: "Некоректний ID сканування"
            });
        }

        // Отримуємо основну інформацію про сканування
        const scanQuery = `
    SELECT
        id,
        url,
        risk_score,
        status,
        ssl_info AS "sslInfo",
        domain_info AS "domainInfo",
        redirect_info AS "redirectInfo",
        spoofing_info AS "spoofingInfo",
        page_content_info AS "pageContentInfo",
        created_at
    FROM scans
    WHERE id = $1 AND user_id = $2
`;

const scanResponse = await pool.query(scanQuery, [
    id,
    req.user.userId
]);
        // Перевіряємо, чи існує таке сканування
        if (scanResponse.rows.length === 0) {
            return res.status(404).json({
                message: "Сканування не знайдено"
            });
        }

        // Отримуємо всі виявлені ознаки
        const detailsQuery = `
            SELECT feature, detected, risk_points, description
            FROM scan_details
            WHERE scan_id = $1
            ORDER BY id ASC
        `;

        const detailsResponse = await pool.query(
            detailsQuery,
            [id]
        );

        // Повертаємо повну інформацію
        res.status(200).json({
            message: "Деталі сканування успішно отримано",
            scan: scanResponse.rows[0],
            details: detailsResponse.rows
        });

    } catch (error) {
        console.error("Get scan details error:", error);

        res.status(500).json({
            message: "Помилка під час отримання деталей сканування"
        });
    }
}

// Отримання статистики сканувань
async function getScanStats(req, res) {
    try {
        const statsQuery = `
    SELECT
        COUNT(*)::int AS "totalScans",

        COUNT(*) FILTER (
            WHERE status = 'safe'
        )::int AS "safeCount",

        COUNT(*) FILTER (
            WHERE status = 'suspicious'
        )::int AS "suspiciousCount",

        COUNT(*) FILTER (
            WHERE status = 'dangerous'
        )::int AS "dangerousCount",

        COUNT(*) FILTER (
            WHERE status IN ('invalid', 'unknown')
        )::int AS "unevaluatedCount",

        COALESCE(
            ROUND(AVG(risk_score)::numeric, 1),
            0
        )::float AS "averageRiskScore"

    FROM scans
    WHERE user_id = $1
`;

        const activityQuery = `
            SELECT
                TO_CHAR(days.day, 'YYYY-MM-DD') AS date,
                COUNT(scans.id)::int AS count

            FROM GENERATE_SERIES(
                CURRENT_DATE - INTERVAL '6 days',
                CURRENT_DATE,
                INTERVAL '1 day'
            ) AS days(day)

            LEFT JOIN scans
                ON scans.created_at >= days.day
                AND scans.created_at < days.day + INTERVAL '1 day'
                AND scans.user_id = $1

            GROUP BY days.day
            ORDER BY days.day
        `;

        // 3. П'ять URL з найвищим ризиком
        const riskyQuery = `
            SELECT id, url, risk_score, status, created_at
            FROM scans
            WHERE user_id = $1
            ORDER BY risk_score DESC NULLS LAST, created_at DESC          
            LIMIT 5
            
        `;
        const userId = req.user.userId;

        const [statsResult, activityResult, riskyResult] =
            await Promise.all([
            pool.query(statsQuery, [userId]),
            pool.query(activityQuery, [userId]),
            pool.query(riskyQuery, [userId])
        ]);

        // 4. Повертаємо статистику
        res.status(200).json({
            message: "Статистику успішно отримано",
            stats: statsResult.rows[0],
            weeklyActivity: activityResult.rows,
            topRiskyUrls: riskyResult.rows
        });

    } catch (error) {
        console.error("Get scan stats error:", error);

        res.status(500).json({
            message: "Помилка під час отримання статистики"
        });
    }
}
async function clearScanHistory(req, res) {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Видаляємо деталі тільки власних сканувань.
        await client.query(`
            DELETE FROM scan_details
            WHERE scan_id IN (
                SELECT id
                FROM scans
                WHERE user_id = $1
            )
        `, [req.user.userId]);

        // Видаляємо тільки власні сканування.
        await client.query(`
            DELETE FROM scans
            WHERE user_id = $1
        `, [req.user.userId]);

        await client.query("COMMIT");

        res.status(200).json({
            message: "Історію сканувань успішно очищено"
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("Clear history error:", error);

        res.status(500).json({
            message: "Не вдалося очистити історію сканувань"
        });

    } finally {
        client.release();
    }
}

module.exports = {
    scanUrl,
    getScans,
    getScanDetails,
    getScanStats,
    clearScanHistory
};