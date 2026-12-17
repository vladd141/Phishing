
const tls = require("node:tls");
const net = require("node:net");

const {
    resolvePublicAddress
} = require("./ipSecurity");


// =====================================================
// 1. ФОРМУВАННЯ РЕЗУЛЬТАТУ ПОМИЛКИ
// =====================================================

function createErrorResult(message) {
    return {
        checked: true,
        status: "error",
        valid: null,
        riskPoints: 0,
        error: message
    };
}


// =====================================================
// 2. ПЕРЕВІРКА SSL/TLS-СЕРТИФІКАТА
// =====================================================

async function checkSslCertificate(inputUrl) {

    try {
        const url = inputUrl instanceof URL
            ? inputUrl
            : new URL(inputUrl);

        // SSL актуальний лише для HTTPS.
        if (url.protocol !== "https:") {
            return {
                checked: false,
                status: "not_applicable",
                valid: null,
                riskPoints: 0,
                message: "Посилання не використовує HTTPS"
            };
        }

        const hostname = url.hostname
            .replace(/^\[|\]$/g, "")
            .replace(/\.$/, "")
            .toLowerCase();

        const port = url.port === "" ? 443 : Number(url.port);
        if (port !== 443) {
            return createErrorResult(
                "Дозволений тільки HTTPS-порт 443"
            );
        }

        // Отримуємо перевірену публічну IP-адресу.
        const serverAddress = await resolvePublicAddress(
            hostname
        );

        // Встановлюємо TLS-з'єднання.
        return await new Promise(resolve => {

            let finished = false;
            let socket;
            let timer;

            // Завершення перевірки.
            function finish(result) {

                if (finished) {
                    return;
                }

                finished = true;

                clearTimeout(timer);

                if (socket && !socket.destroyed) {
                    socket.destroy();
                }

                resolve(result);
            }

            try {

                // Створюємо TLS-з'єднання
                // без повторного DNS-запиту.
                socket = tls.connect(
                    {
                        host: serverAddress.address,
                        port,

                        // Перевіряємо сертифікат
                        // саме для початкового домену.
                        servername: net.isIP(hostname)
                            ? undefined
                            : hostname,

                        // Дозволяємо отримати сертифікат,
                        // навіть якщо він недійсний.
                        rejectUnauthorized: false
                    },

                    () => {

                        const certificate =
                            socket.getPeerCertificate();

                        if (
                            !certificate ||
                            Object.keys(certificate).length === 0
                        ) {
                            finish(
                                createErrorResult(
                                    "Сертифікат сервера не отримано"
                                )
                            );

                            return;
                        }

                        const now = Date.now();

                        const validFrom = new Date(
                            certificate.valid_from
                        ).getTime();

                        const validTo = new Date(
                            certificate.valid_to
                        ).getTime();

                        // Перевіряємо відповідність домену.
                        const identityError =
                            tls.checkServerIdentity(
                                hostname,
                                certificate
                            );

                        const reasons = [];

                        // Перевірка довіри до сертифіката.
                        if (!socket.authorized) {
                            reasons.push(
                                `Помилка перевірки сертифіката: ${
                                    socket.authorizationError ||
                                    "невідома причина"
                                }`
                            );
                        }

                        // Перевірка доменного імені.
                        if (identityError) {
                            reasons.push(
                                `Сертифікат не відповідає домену: ${
                                    identityError.message
                                }`
                            );
                        }

                        // Перевірка строку дії.
                        if (
                            !Number.isFinite(validFrom) ||
                            !Number.isFinite(validTo)
                        ) {
                            reasons.push(
                                "Не вдалося визначити строк дії сертифіката"
                            );
                        } else {

                            if (now < validFrom) {
                                reasons.push(
                                    "Сертифікат ще не почав діяти"
                                );
                            }

                            if (now >= validTo) {
                                reasons.push(
                                    "Термін дії сертифіката закінчився"
                                );
                            }
                        }

                        const valid = reasons.length === 0;

                        // Повертаємо результат перевірки.
                        finish({

                            checked: true,

                            status: valid
                                ? "valid"
                                : "invalid",

                            valid,

                            hostname,

                            protocol: socket.getProtocol(),

                            subject:
                                certificate.subject?.CN ||
                                certificate.subject?.O ||
                                null,

                            issuer:
                                certificate.issuer?.CN ||
                                certificate.issuer?.O ||
                                null,

                            validFrom:
                                Number.isFinite(validFrom)
                                    ? new Date(validFrom).toISOString()
                                    : null,

                            validTo:
                                Number.isFinite(validTo)
                                    ? new Date(validTo).toISOString()
                                    : null,

                            daysRemaining:
                                Number.isFinite(validTo)
                                    ? Math.ceil(
                                        (validTo - now) /
                                        (1000 * 60 * 60 * 24)
                                    )
                                    : null,

                            fingerprint:
                                certificate.fingerprint256 || null,

                            reasons
                        });
                    }
                );

                // Абсолютний таймаут TLS-перевірки.
                timer = setTimeout(() => {

                    finish(
                        createErrorResult(
                            "Перевищено час очікування SSL-з'єднання"
                        )
                    );

                }, 7000);

                // Обробка помилок з'єднання.
                socket.on("error", error => {

                    finish(
                        createErrorResult(error.message)
                    );

                });

            } catch (error) {

                finish(
                    createErrorResult(error.message)
                );
            }
        });

    } catch (error) {

        return createErrorResult(error.message);
    }
}


// =====================================================
// 3. ЕКСПОРТ
// =====================================================

module.exports = checkSslCertificate;
