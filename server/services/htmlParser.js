
const cheerio = require("cheerio");

const MAX_TEXT_LENGTH = 12000;
const MAX_HEADINGS = 20;
const MAX_FORMS = 30;
const MAX_LINKS = 50;

function normalizeText(value) {
    return String(value || "")
        .replace(/\s+/g, " ")
        .trim();
}

function getSafeUrl(value, baseUrl) {
    try {
        const parsedUrl = new URL(value, baseUrl);

        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
            return null;
        }

        return {
            url: `${parsedUrl.origin}${parsedUrl.pathname}`,
            hostname: parsedUrl.hostname
        };
    } catch {
        return null;
    }
}

function parseHtml(html, finalUrl) {
    if (typeof html !== "string" || !html.trim()) {
        throw new Error("HTML-сторінка порожня або має неправильний формат");
    }

    let baseUrl;

    try {
        baseUrl = new URL(finalUrl);
    } catch {
        throw new Error("Некоректна URL-адреса сторінки");
    }

    const $ = cheerio.load(html);

    // Отримуємо метадані до видалення head.
    const title = normalizeText($("title").first().text());

    const metaDescription = normalizeText(
        $('meta[name="description"]').attr("content")
    );

    // Видаляємо елементи, які не потрібні для аналізу тексту.
    $(
        "script, style, noscript, iframe, svg, canvas, template, " +
        "object, embed, head"
    ).remove();

    // Заголовки сторінки.
    const headings = [];

    $("h1, h2, h3, h4, h5, h6").each((_, element) => {
        if (headings.length >= MAX_HEADINGS) return false;

        const text = normalizeText($(element).text());

        if (text) {
            headings.push({
                level: element.tagName.toLowerCase(),
                text
            });
        }
    });

    // Основний текст сторінки.
    const fullPageText = normalizeText($("body").text());

    const pageText = fullPageText.slice(0, MAX_TEXT_LENGTH);

    // Аналіз форм.
    const forms = [];

    const formCount = $("form").length;

    $("form").each((_, element) => {
        if (forms.length >= MAX_FORMS) return false;

        const form = $(element);

        const method = (
            form.attr("method") || "GET"
        ).toUpperCase();

        const rawAction = form.attr("action") || baseUrl.href;
        const safeAction = getSafeUrl(rawAction, baseUrl.href);

        const inputs = [];

        form.find("input, textarea, select").each((_, input) => {
            const field = $(input);

            const type = (
                field.attr("type") ||
                (input.tagName === "textarea" ? "textarea" : "text")
            ).toLowerCase();

            inputs.push({
                type,
                name: field.attr("name") || null,
                required: field.is("[required]")
            });
        });

        const hasPasswordField = inputs.some(
            input => input.type === "password"
        );

        const hasEmailField = inputs.some(
            input => input.type === "email"
        );

        const submitButtons = [];

        form.find(
            'button[type="submit"], input[type="submit"], button:not([type])'
        ).each((_, button) => {
            const text = normalizeText(
                $(button).text() || $(button).attr("value")
            );

            if (text) {
                submitButtons.push(text.slice(0, 100));
            }
        });

        forms.push({
            method,
            action: safeAction?.url || null,
            actionHostname: safeAction?.hostname || null,

            isExternalAction:
                safeAction !== null &&
                safeAction.hostname !== baseUrl.hostname,

            hasPasswordField,
            hasEmailField,
            inputs: inputs.slice(0, 20),
            submitButtons: submitButtons.slice(0, 5)
        });
    });

    // Аналіз посилань.
    let totalLinks = 0;
    let externalLinks = 0;

    const links = [];

    $("a[href]").each((_, element) => {
        totalLinks++;

        const safeUrl = getSafeUrl(
            $(element).attr("href"),
            baseUrl.href
        );

        if (!safeUrl) return;

        const isExternal = safeUrl.hostname !== baseUrl.hostname;

        if (isExternal) {
            externalLinks++;
        }

        if (links.length < MAX_LINKS) {
            links.push({
                text: normalizeText($(element).text()).slice(0, 150),
                hostname: safeUrl.hostname,
                isExternal
            });
        }
    });

    return {
        pageUrl: baseUrl.origin + baseUrl.pathname,

        title,
        metaDescription,

        headings,

        pageText,
        pageTextTruncated: fullPageText.length > MAX_TEXT_LENGTH,

        forms,
        formCount,

        passwordFormCount: forms.filter(
            form => form.hasPasswordField
        ).length,

        externalFormCount: forms.filter(
            form => form.isExternalAction
        ).length,

        totalLinks,
        externalLinks,
        links
    };
}

module.exports = { parseHtml };
