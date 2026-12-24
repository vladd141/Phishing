
const tls = require("node:tls");
const net = require("node:net");

const {
    resolvePublicAddress
} = require("./ipSecurity");

function createErrorResult(message) {
    return {
        checked: true,
        status: "error",
        valid: null,
        riskPoints: 0,
        error: message
    };
}


async function checkSslCertificate(inputUrl) {

    try {
        const url = inputUrl instanceof URL
            ? inputUrl
            : new URL(inputUrl);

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

        const serverAddress = await resolvePublicAddress(
            hostname
        );

        return await new Promise(resolve => {

            let finished = false;
            let socket;
            let timer;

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

                socket = tls.connect(
                    {
                        host: serverAddress.address,
                        port,

                        servername: net.isIP(hostname)
                            ? undefined
                            : hostname,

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

                        const identityError =
                            tls.checkServerIdentity(
                                hostname,
                                certificate
                            );

                        const reasons = [];

                        if (!socket.authorized) {
                            reasons.push(
                                `Помилка перевірки сертифіката: ${socket.authorizationError ||
                                "невідома причина"
                                }`
                            );
                        }

                        if (identityError) {
                            reasons.push(
                                `Сертифікат не відповідає домену: ${identityError.message
                                }`
                            );
                        }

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

                timer = setTimeout(() => {

                    finish(
                        createErrorResult(
                            "Перевищено час очікування SSL-з'єднання"
                        )
                    );

                }, 7000);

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



module.exports = checkSslCertificate;
