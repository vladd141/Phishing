
const http = require("node:http");
const https = require("node:https");
const net = require("node:net");
const { parse } = require("tldts");

const { resolvePublicAddress } = require("./ipSecurity");

const MAX_REDIRECTS = 10;
const REQUEST_TIMEOUT = 7000;
const MAX_URL_LENGTH = 2048;
const MAX_SCAN_DURATION = 30000;

// Отримує основний домен.
function getMainDomain(hostname) {
    const normalizedHostname = hostname
        .replace(/^\[|\]$/g, "")
        .toLowerCase();

    const result = parse(normalizedHostname);

    return result.domain || normalizedHostname;
}

// Перевіряє URL та дозволений порт.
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
        throw new Error(
            "Дозволені тільки порти 80 для HTTP та 443 для HTTPS"
        );
    }

    if (!url.hostname) {
        throw new Error("Не вказано домен");
    }

    if (url.href.length > MAX_URL_LENGTH) {
        throw new Error("URL занадто довгий");
    }
}

// Перевіряє, чи не вийшов загальний час сканування.
function withDeadline(promise, deadline) {
    const remaining = deadline - Date.now();

    if (remaining <= 0) {
        return Promise.reject(
            new Error("Перевищено загальний час перевірки редиректів")
        );
    }

    let timer;

    return Promise.race([
        promise,
        new Promise((_, reject) => {
            timer = setTimeout(() => {
                reject(
                    new Error("Перевищено загальний час перевірки редиректів")
                );
            }, remaining);
        })
    ]).finally(() => {
        clearTimeout(timer);
    });
}

// Виконує HTTP-запит до конкретної перевіреної IP-адреси.
function makeRequest(url, serverAddress, timeoutMs) {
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

        function succeed(result) {
            if (settled) return;

            settled = true;
            cleanup();
            resolve(result);
        }

        function fail(error) {
            if (settled) return;

            settled = true;
            cleanup();
            reject(error);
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

                // SSL перевіряється окремим модулем.
                rejectUnauthorized: false,

                servername: isHttps && !isIpAddress
                    ? hostname
                    : undefined,

                headers: {
                    "User-Agent": "PhishingDetector/1.0",
                    "Connection": "close"
                },

                // Підключаємося тільки до перевіреної IP-адреси.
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

            // Абсолютний таймаут HTTP-запиту.
            timer = setTimeout(() => {
                const error = new Error(
                    "Перевищено час HTTP-запиту"
                );

                request.destroy(error);
                fail(error);
            }, timeoutMs);

            request.on("response", response => {
                const result = {
                    statusCode: response.statusCode,
                    location: response.headers.location || null
                };

                succeed(result);

                // Вміст відповіді нам не потрібен.
                response.destroy();
            });

            request.on("error", error => {
                fail(error);
            });

            request.end();

        } catch (error) {
            fail(error);
        }
    });
}

// Основна перевірка редиректів.
async function checkRedirects(inputUrl) {
    const redirects = [];

    let originalUrl;
    let currentUrl;

    const deadline = Date.now() + MAX_SCAN_DURATION;

    try {
        // Перевіряємо довжину до створення URL.
        const inputUrlString = inputUrl instanceof URL
    ? inputUrl.href
    : String(inputUrl);


    if (
    !inputUrlString ||
    inputUrlString.length > MAX_URL_LENGTH
) {
    throw new Error("Некоректний або занадто довгий URL");
}

originalUrl = new URL(inputUrlString);
currentUrl = new URL(inputUrlString);

        // Фрагмент не передається серверу.
        originalUrl.hash = "";
        currentUrl.hash = "";

        validateUrl(currentUrl);

        const originalDomain = getMainDomain(
            currentUrl.hostname
        );

        const visitedUrls = new Set();

        let redirectCount = 0;

        while (true) {
            // Перевіряємо загальний час.
            if (Date.now() >= deadline) {
                throw new Error(
                    "Перевищено загальний час перевірки редиректів"
                );
            }

            validateUrl(currentUrl);

            // Захист від циклічних редиректів.
            const currentUrlString = currentUrl.href;

            if (visitedUrls.has(currentUrlString)) {
                throw new Error("Виявлено цикл редиректів");
            }

            visitedUrls.add(currentUrlString);

            // Перевіряємо IP кожного домену.
            const serverAddress = await withDeadline(
                resolvePublicAddress(currentUrl.hostname),
                deadline
            );

            const remainingTime = deadline - Date.now();

            if (remainingTime <= 0) {
                throw new Error(
                    "Перевищено загальний час перевірки редиректів"
                );
            }

            // Виконуємо запит до перевіреної IP.
            const response = await makeRequest(
                currentUrl,
                serverAddress,
                Math.min(REQUEST_TIMEOUT, remainingTime)
            );

            const statusCode = response.statusCode;

            // Якщо редиректу немає — завершуємо перевірку.
            if (
                ![301, 302, 303, 307, 308].includes(statusCode) ||
                !response.location
            ) {
                break;
            }

            if (redirectCount >= MAX_REDIRECTS) {
                throw new Error(
                    "Перевищено максимальну кількість редиректів"
                );
            }

            // Перевіряємо заголовок Location до парсингу.
            const inputUrlString = String(inputUrl);


            if (
    typeof response.location !== "string" ||
    response.location.length === 0 ||
    response.location.length > MAX_URL_LENGTH
) {
    throw new Error(
        "Адреса редиректу некоректна або занадто довга"
    );
}
            let nextUrl;

            try {
                nextUrl = new URL(
                    response.location,
                    currentUrl
                );
            } catch {
                throw new Error(
                    "Отримано некоректну адресу редиректу"
                );
            }

            nextUrl.hash = "";

            validateUrl(nextUrl);

            const fromDomain = getMainDomain(
                currentUrl.hostname
            );

            const toDomain = getMainDomain(
                nextUrl.hostname
            );

            redirects.push({
                from: currentUrl.href,
                to: nextUrl.href,
                statusCode,

                fromDomain,
                toDomain,

                domainChanged: fromDomain !== toDomain
            });

            redirectCount++;

            currentUrl = nextUrl;
        }

        const finalDomain = getMainDomain(
            currentUrl.hostname
        );

        const crossDomain = originalDomain !== finalDomain;

        return {
            checked: true,
            status: "completed",

            originalUrl: originalUrl.href,
            finalUrl: currentUrl.href,

            originalDomain,
            finalDomain,

            redirectCount,
            redirects,

            domainChanged: crossDomain,
            crossDomain,
            changedDomain: crossDomain,

            riskPoints: 0,
            error: null
        };

    } catch (error) {
        return {
            checked: true,
            status: "error",

            originalUrl: inputUrl,
            finalUrl: currentUrl
                ? currentUrl.href
                : inputUrl,

            redirectCount: redirects.length,
            redirects,

            domainChanged: false,
            crossDomain: false,
            changedDomain: false,

            riskPoints: 0,
            error: error.message
        };
    }
}

module.exports = checkRedirects;
