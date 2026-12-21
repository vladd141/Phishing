
const http = require("node:http");
const https = require("node:https");
const net = require("node:net");

const { resolvePublicAddress } = require("./ipSecurity");

const MAX_REDIRECTS = 5;
const MAX_URL_LENGTH = 2048;
const MAX_HTML_SIZE = 1024 * 1024; // 1 MB

const REQUEST_TIMEOUT = 7000;
const MAX_DOWNLOAD_DURATION = 20000;

const REDIRECT_CODES = [301, 302, 303, 307, 308];


// =====================================================
// 1. ПЕРЕВІРКА URL
// =====================================================

function validateUrl(url) {
    if (!["http:", "https:"].includes(url.protocol)) {
        throw new Error("Дозволені тільки HTTP та HTTPS");
    }

    if (url.username || url.password) {
        throw new Error("URL не повинен містити логін або пароль");
    }

    const expectedPort = url.protocol === "https:" ? 443 : 80;

    const actualPort = url.port === ""
        ? expectedPort
        : Number(url.port);

    if (actualPort !== expectedPort) {
        throw new Error("Дозволені тільки порти 80 та 443");
    }

    if (!url.hostname) {
        throw new Error("Не вказано домен");
    }

    if (url.href.length > MAX_URL_LENGTH) {
        throw new Error("URL занадто довгий");
    }
}


// =====================================================
// 2. HTTP-ЗАПИТ ДО ПЕРЕВІРЕНОЇ IP
// =====================================================

function requestPage(url, serverAddress, timeoutMs) {
    return new Promise((resolve, reject) => {
        const isHttps = url.protocol === "https:";

        const protocol = isHttps ? https : http;

        const hostname = url.hostname.replace(/^\[|\]$/g, "");

        const isIpAddress = net.isIP(hostname) !== 0;

        let request;
        let timer;
        let settled = false;

        function cleanup() {
            clearTimeout(timer);
        }

        function fail(error) {
            if (settled) return;

            settled = true;
            cleanup();

            if (request) {
                request.destroy();
            }

            reject(error);
        }

        function succeed(result) {
            if (settled) return;

            settled = true;
            cleanup();

            resolve(result);
        }

        try {
            request = protocol.request({
                protocol: url.protocol,
                hostname,
                port: isHttps ? 443 : 80,

                path: url.pathname + url.search,

                method: "GET",

                agent: false,

                maxHeaderSize: 16 * 1024,

                // Сертифікат перевіряється окремим модулем.
                rejectUnauthorized: false,

                servername: isHttps && !isIpAddress
                    ? hostname
                    : undefined,

                headers: {
                    "User-Agent": "PhishingDetector/1.0",
                    "Accept": "text/html,application/xhtml+xml",
                    "Accept-Encoding": "identity",
                    "Connection": "close"
                },

                // Не виконуємо повторний DNS lookup.
                // Використовуємо тільки перевірену IP.
                lookup: (lookupHostname, options, callback) => {
                    if (typeof options === "function") {
                        callback = options;
                        options = {};
                    }

                    if (options && options.all) {
                        callback(null, [{
                            address: serverAddress.address,
                            family: serverAddress.family
                        }]);
                    } else {
                        callback(
                            null,
                            serverAddress.address,
                            serverAddress.family
                        );
                    }
                }
            });

            // Абсолютний таймаут запиту.
            timer = setTimeout(() => {
                const error = new Error(
                    "Перевищено час завантаження сторінки"
                );

                error.code = "REQUEST_TIMEOUT";

                fail(error);
            }, timeoutMs);

            request.on("error", error => {
                fail(error);
            });

            request.on("response", response => {
                const statusCode = response.statusCode;

                // Перенаправлення.
                if (
                    REDIRECT_CODES.includes(statusCode) &&
                    response.headers.location
                ) {
                    const location = response.headers.location;

                    if (
                        typeof location !== "string" ||
                        location.length === 0 ||
                        location.length > MAX_URL_LENGTH
                    ) {
                        response.destroy();

                        fail(new Error(
                            "Некоректна адреса перенаправлення"
                        ));

                        return;
                    }

                    const result = {
                        statusCode,
                        location,
                        html: null,
                        contentType: null
                    };

                    response.destroy();

                    succeed(result);
                    return;
                }

                // Перевіряємо успішність HTTP-відповіді.
                if (statusCode < 200 || statusCode >= 300) {
                    response.destroy();

                    fail(new Error(
                        `Сервер повернув HTTP ${statusCode}`
                    ));

                    return;
                }

                const contentType = String(
                    response.headers["content-type"] || ""
                ).toLowerCase();

                if (
                    !contentType.includes("text/html") &&
                    !contentType.includes("application/xhtml+xml")
                ) {
                    response.destroy();

                    fail(new Error(
                        "Сторінка не містить HTML-контенту"
                    ));

                    return;
                }

                // Перевіряємо Content-Length,
                // якщо сервер його надав.
                const contentLength = Number(
                    response.headers["content-length"]
                );

                if (
                    Number.isFinite(contentLength) &&
                    contentLength > MAX_HTML_SIZE
                ) {
                    response.destroy();

                    fail(new Error(
                        "Розмір HTML перевищує 1 МБ"
                    ));

                    return;
                }

                const chunks = [];

                let receivedSize = 0;

                response.on("data", chunk => {
                    receivedSize += chunk.length;

                    if (receivedSize > MAX_HTML_SIZE) {
                        response.destroy();

                        fail(new Error(
                            "Розмір HTML перевищує 1 МБ"
                        ));

                        return;
                    }

                    chunks.push(chunk);
                });

                response.on("end", () => {
                    if (settled) return;

                    succeed({
                        statusCode,
                        location: null,
                        contentType,
                        html: Buffer.concat(chunks).toString("utf8")
                    });
                });

                response.on("error", error => {
                    fail(error);
                });
            });

            request.end();

        } catch (error) {
            fail(error);
        }
    });
}


// =====================================================
// 3. ЗАВАНТАЖЕННЯ HTML З УРАХУВАННЯМ REDIRECTS
// =====================================================
function resolveWithTimeout(hostname, timeoutMs) {
    let timer;

    return Promise.race([
        resolvePublicAddress(hostname),

        new Promise((_, reject) => {
            timer = setTimeout(() => {
                reject(new Error("Перевищено час DNS-запиту"));
            }, timeoutMs);
        })
    ]).finally(() => {
        clearTimeout(timer);
    });
}
async function fetchPageContent(inputUrl) {
    const startedAt = Date.now();

    const deadline = startedAt + MAX_DOWNLOAD_DURATION;

    let currentUrl;

    let redirectCount = 0;

    const visitedUrls = new Set();

    try {
        const inputUrlString = inputUrl instanceof URL
            ? inputUrl.href
            : String(inputUrl);

        if (
            !inputUrlString ||
            inputUrlString.length > MAX_URL_LENGTH
        ) {
            throw new Error("Некоректний або занадто довгий URL");
        }

        currentUrl = new URL(inputUrlString);

        currentUrl.hash = "";

        validateUrl(currentUrl);

        while (true) {
            const remainingTime = deadline - Date.now();

            if (remainingTime <= 0) {
                throw new Error(
                    "Перевищено загальний час завантаження HTML"
                );
            }

            validateUrl(currentUrl);

            const currentUrlString = currentUrl.href;

            // Захист від циклів перенаправлень.
            if (visitedUrls.has(currentUrlString)) {
                throw new Error("Виявлено цикл перенаправлень");
            }

            visitedUrls.add(currentUrlString);

            // Перевіряємо кожну IP-адресу.
            const serverAddress = await resolveWithTimeout(
    currentUrl.hostname,
    Math.min(5000, remainingTime)
);

            const requestTimeRemaining = deadline - Date.now();

            if (requestTimeRemaining <= 0) {
                throw new Error(
                    "Перевищено загальний час завантаження HTML"
                );
            }

            // Завантажуємо відповідь з перевіреної IP.
            const response = await requestPage(
                currentUrl,
                serverAddress,
                Math.min(REQUEST_TIMEOUT, requestTimeRemaining)
            );

            // Якщо це не перенаправлення — повертаємо HTML.
            if (!response.location) {
                return {
                    status: "completed",
                    finalUrl: currentUrl.href,
                    redirectCount,
                    contentType: response.contentType,
                    html: response.html,
                    htmlSize: Buffer.byteLength(response.html, "utf8"),
                    duration: Date.now() - startedAt
                };
            }

            if (redirectCount >= MAX_REDIRECTS) {
                throw new Error(
                    "Перевищено максимальну кількість перенаправлень"
                );
            }

            // Формуємо наступний URL.
            const nextUrl = new URL(
                response.location,
                currentUrl
            );

            nextUrl.hash = "";

            validateUrl(nextUrl);

            currentUrl = nextUrl;

            redirectCount++;
        }

    } catch (error) {
        return {
            status: "error",
            finalUrl: currentUrl
                ? currentUrl.href
                : String(inputUrl),
            redirectCount,
            html: null,
            error: error.message,
            duration: Date.now() - startedAt
        };
    }
}


// =====================================================
// 4. ЕКСПОРТ
// =====================================================

module.exports = {
    fetchPageContent
};
