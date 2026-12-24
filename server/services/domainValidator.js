
const dns = require("node:dns").promises;

// Перевірка існування домену через DNS.
async function validateDomain(hostname) {
    let timeout;

    try {
        const addresses = await Promise.race([
            dns.lookup(hostname, {
                all: true,
                verbatim: true
            }),

            new Promise((_, reject) => {
                timeout = setTimeout(() => {
                    const error = new Error("DNS lookup timeout");
                    error.code = "DNS_TIMEOUT";
                    reject(error);
                }, 5000);
            })
        ]);

        if (!addresses || addresses.length === 0) {
            return {
                status: "invalid",
                error: "DNS не повернув IP-адресу домену"
            };
        }

        return {
            status: "valid",
            addresses
        };

    } catch (error) {
        if (
            error.code === "ENOTFOUND" ||
            error.code === "ENODATA"
        ) {
            return {
                status: "invalid",
                error: "Домен не знайдено через DNS"
            };
        }

        return {
            status: "unknown",
            error: error.message
        };

    } finally {
        clearTimeout(timeout);
    }
}

module.exports = validateDomain;
