
const analyzeUrl = require("../services/urlAnalyzer");
const pool = require("../config/db");

// Сканування URL та збереження результату
async function scanUrl(req, res) {
    let client;
    let transactionStarted = false;

    try {
        const { url } = req.body;

        // 1. Перевіряємо, чи передано URL
        if (!url || typeof url !== "string") {
            return res.status(400).json({
                message: "Необхідно вказати URL"
            });
        }

        const normalizedUrl = url.trim();

        // 2. Перевіряємо формат URL
        let parsedUrl;

        try {
            parsedUrl = new URL(normalizedUrl);
        } catch {
            return res.status(400).json({
                message: "Некоректний формат URL"
            });
        }

        // 3. Дозволяємо тільки HTTP та HTTPS
        if (
            parsedUrl.protocol !== "http:" &&
            parsedUrl.protocol !== "https:"
        ) {
            return res.status(400).json({
                message: "Дозволені тільки HTTP та HTTPS посилання"
            });
        }

        // 4. Забороняємо URL з логіном або паролем
        if (parsedUrl.username || parsedUrl.password) {
            return res.status(400).json({
                message: "URL не повинен містити облікові дані"
            });
        }

        // 5. Аналізуємо URL
        const result = analyzeUrl(normalizedUrl);

        // 6. Отримуємо з'єднання з PostgreSQL
        client = await pool.connect();

        // 7. Починаємо транзакцію
        await client.query("BEGIN");
        transactionStarted = true;

        // 8. Зберігаємо результат сканування
        const scanQuery = `
            INSERT INTO scans (url, risk_score, status)
            VALUES ($1, $2, $3)
            RETURNING id
        `;

        const scanResponse = await client.query(scanQuery, [
            result.url,
            result.riskScore,
            result.status
        ]);

        const scanId = scanResponse.rows[0].id;

        // 9. Зберігаємо виявлені ознаки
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

        // 10. Підтверджуємо транзакцію
        await client.query("COMMIT");
        transactionStarted = false;

        // 11. Повертаємо результат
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
                console.error("Rollback error:", rollbackError.message);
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
            ORDER BY created_at DESC
        `;

        const result = await pool.query(query);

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
            SELECT id, url, risk_score, status, created_at
            FROM scans
            WHERE id = $1
        `;

        const scanResponse = await pool.query(scanQuery, [id]);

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


module.exports = {
    scanUrl,
    getScans,
    getScanDetails
};