import { translations } from "./translations";
import type {
    BannerNode,
    CachedGitHubSkills,
    ColorScheme,
    GitHubLanguageStat,
    HuggingFaceApiResponse,
    LanguageCode,
    TranslationKey
} from "./types";

interface WebkitAudioWindow extends Window {
    webkitAudioContext?: typeof AudioContext;
}

document.addEventListener("DOMContentLoaded", () => {
    /* ==================================================================
       1. SUBTLE WEB AUDIO CLICK FEEDBACK
       ================================================================== */
    let audioCtx: AudioContext | null = null;

    function playClickTone(freq = 540): void {
        try {
            if (!audioCtx) {
                const win = window as WebkitAudioWindow;
                const AudioContextClass = window.AudioContext || win.webkitAudioContext;
                if (!AudioContextClass) return;
                audioCtx = new AudioContextClass();
            }
            if (audioCtx.state === "suspended") {
                void audioCtx.resume();
            }
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
            gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0008, audioCtx.currentTime + 0.06);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.06);
        } catch {
            // Audio playback unavailable or blocked by browser policy
        }
    }

    /* ==================================================================
       2. TOAST HELPER
       ================================================================== */
    const toastEl = document.getElementById("toast");
    const toastText = document.getElementById("toastText");
    let toastTimer: number | undefined;

    function showToast(msg: string): void {
        if (!toastEl || !toastText) return;
        toastText.textContent = msg;
        toastEl.classList.add("show");
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => toastEl.classList.remove("show"), 2500);
    }

    /* ==================================================================
       3. PRELOADER + INITIAL REVEALS & COUNTERS
       ================================================================== */
    const preloaderEl = document.getElementById("loader");
    const preloaderBar = document.getElementById("preloaderBar");
    const yearEl = document.getElementById("year");
    if (yearEl) {
        yearEl.textContent = String(new Date().getFullYear());
    }

    requestAnimationFrame(() => {
        if (preloaderBar) preloaderBar.style.width = "100%";
    });

    window.setTimeout(() => {
        preloaderEl?.classList.add("hide");
        initRevealAndCounters();
    }, 620);

    function animateCounter(el: HTMLElement, duration = 1500): void {
        const target = parseInt(el.dataset.target ?? "", 10);
        if (Number.isNaN(target)) return;
        const startTime = performance.now();

        function step(now: number): void {
            const progress = Math.min((now - startTime) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            el.textContent = String(Math.max(1, Math.round(eased * target)));
            if (progress < 1) {
                requestAnimationFrame(step);
            } else {
                el.textContent = String(target);
            }
        }
        requestAnimationFrame(step);
    }

    function initRevealAndCounters(): void {
        const revealObs = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("is-visible");
                        revealObs.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.12 }
        );

        document.querySelectorAll<HTMLElement>(".reveal").forEach((el) => revealObs.observe(el));

        const counterContainer = document.querySelector<HTMLElement>(".profile__info");
        if (counterContainer) {
            const counterObs = new IntersectionObserver(
                (entries) => {
                    entries.forEach((entry) => {
                        if (entry.isIntersecting) {
                            counterContainer
                                .querySelectorAll<HTMLElement>(".counter")
                                .forEach((counterEl) => animateCounter(counterEl));
                            counterObs.disconnect();
                        }
                    });
                },
                { threshold: 0.4 }
            );
            counterObs.observe(counterContainer);
        }

        let skillsAnimated = false;
        const skillsSection = document.getElementById("skills");
        if (skillsSection) {
            const skillObs = new IntersectionObserver(
                (entries) => {
                    entries.forEach((entry) => {
                        if (entry.isIntersecting) {
                            skillsAnimated = true;
                            skillsSection
                                .querySelectorAll<HTMLElement>(".progress-bar")
                                .forEach((bar) => {
                                    if (bar.dataset.width) {
                                        bar.style.width = bar.dataset.width;
                                    }
                                });
                            skillObs.disconnect();
                        }
                    });
                },
                { threshold: 0.25 }
            );
            skillObs.observe(skillsSection);
        }

        /* Live GitHub Top Languages Sync (from @longrcb05 profile card, cached 1h) */
        const langIconMap: Record<string, string> = {
            TypeScript: "fa-solid fa-code",
            JavaScript: "fa-brands fa-js",
            Python: "fa-brands fa-python",
            Java: "fa-brands fa-java",
            HTML: "fa-brands fa-html5",
            CSS: "fa-brands fa-css3-alt",
            PHP: "fa-brands fa-php",
            Dart: "fa-solid fa-mobile-screen",
            "C++": "fa-solid fa-terminal",
            C: "fa-solid fa-terminal",
            "C#": "fa-solid fa-code",
            Other: "fa-solid fa-layer-group"
        };

        function renderGitHubLanguages(langs: GitHubLanguageStat[]): void {
            const container = document.getElementById("githubLangList");
            if (!container || langs.length === 0) return;

            container.innerHTML = langs
                .map((lang) => {
                    const iconClass = langIconMap[lang.name] ?? "fa-solid fa-code";
                    const labelHtml =
                        lang.name === "Other"
                            ? `<span data-i18n="langOther">${translations[currentLang].langOther}</span>`
                            : lang.name;
                    const pct = Math.max(0, Math.min(100, Math.round(lang.percent)));
                    return `
                        <div class="progress__data">
                            <div class="progress__label">
                                <span><i class="${iconClass}"></i> ${labelHtml}</span>
                                <span class="progress__pct">${pct}%</span>
                            </div>
                            <div class="progress">
                                <div class="progress-bar" data-width="${pct}%" style="width: ${skillsAnimated ? `${pct}%` : "0"}"></div>
                            </div>
                        </div>
                    `;
                })
                .join("");
        }

        async function syncGitHubLanguages(): Promise<void> {
            const cacheKey = "gh_langs_longrcb05_v1";
            const ttlMs = 60 * 60 * 1000;

            try {
                const rawCache = localStorage.getItem(cacheKey);
                if (rawCache) {
                    const parsed = JSON.parse(rawCache) as CachedGitHubSkills;
                    if (Date.now() - parsed.updatedAt < ttlMs && parsed.languages.length > 0) {
                        renderGitHubLanguages(parsed.languages);
                        return;
                    }
                }
            } catch {
                // Ignore invalid cache
            }

            try {
                const res = await fetch(
                    "https://raw.githubusercontent.com/longrcb05/longrcb05/main/profile/cards/languages-light.svg"
                );
                if (!res.ok) return;
                const svgText = await res.text();
                const matches = [
                    ...svgText.matchAll(
                        /<text[^>]*x="336"[^>]*>([^<]+)<\/text>\s*<text[^>]*x="594"[^>]*>(\d+)%<\/text>/g
                    )
                ];
                const languages: GitHubLanguageStat[] = matches.map((m) => ({
                    name: m[1].trim(),
                    percent: Number(m[2])
                }));

                if (languages.length > 0) {
                    renderGitHubLanguages(languages);
                    try {
                        const payload: CachedGitHubSkills = {
                            updatedAt: Date.now(),
                            languages
                        };
                        localStorage.setItem(cacheKey, JSON.stringify(payload));
                    } catch {
                        // Storage unavailable
                    }
                }
            } catch {
                // Keep static pre-synced fallback when offline
            }
        }

        void syncGitHubLanguages();
    }

    /* ==================================================================
       4. DARK / LIGHT MODE TOGGLE (MODERN <meta name="color-scheme">)
       ================================================================== */
    const metaColorScheme = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    const themeToggleBtn = document.getElementById("themeToggleBtn");
    const darkMediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    function getSystemScheme(): ColorScheme {
        return darkMediaQuery.matches ? "dark" : "light";
    }

    function getStoredScheme(): ColorScheme | null {
        try {
            const val = localStorage.getItem("color-scheme");
            return val === "light" || val === "dark" ? val : null;
        } catch {
            return null;
        }
    }

    function getRenderedScheme(): ColorScheme {
        return getStoredScheme() ?? getSystemScheme();
    }

    function syncThemeUI(): void {
        const stored = getStoredScheme();
        if (metaColorScheme) {
            metaColorScheme.content = stored ?? "light dark";
        }
        const isDark = getRenderedScheme() === "dark";
        document.body.classList.toggle("dark", isDark);
        themeToggleBtn?.classList.toggle("is-dark", isDark);
    }

    themeToggleBtn?.addEventListener("click", () => {
        const target: ColorScheme = getRenderedScheme() === "dark" ? "light" : "dark";
        playClickTone(target === "dark" ? 420 : 620);
        try {
            if (target === getSystemScheme()) {
                localStorage.removeItem("color-scheme");
            } else {
                localStorage.setItem("color-scheme", target);
            }
        } catch {
            if (metaColorScheme) metaColorScheme.content = target;
        }
        syncThemeUI();
    });

    darkMediaQuery.addEventListener("change", () => syncThemeUI());
    window.addEventListener("storage", (e: StorageEvent) => {
        if (e.key === "color-scheme") syncThemeUI();
    });
    syncThemeUI();

    /* ==================================================================
       5. HEADER SCROLL + TYPING TEXT
       ================================================================== */
    const siteHeader = document.getElementById("siteHeader");
    window.addEventListener(
        "scroll",
        () => {
            siteHeader?.classList.toggle("scrolled", window.scrollY > 40);
        },
        { passive: true }
    );

    const typingEl = document.getElementById("headerTyping");
    const roles: readonly string[] = ["Fullstack Developer", "Software Engineer", "DTU Student", "longrcb05"];
    let roleIdx = 0;
    let charIdx = 0;
    let deleting = false;

    function runTyping(): void {
        if (!typingEl) return;
        const current = roles[roleIdx];
        if (deleting) {
            charIdx--;
            typingEl.textContent = current.slice(0, charIdx);
        } else {
            charIdx++;
            typingEl.textContent = current.slice(0, charIdx);
        }

        let delay = deleting ? 55 : 95;
        if (!deleting && charIdx === current.length) {
            delay = 1600;
            deleting = true;
        } else if (deleting && charIdx === 0) {
            deleting = false;
            roleIdx = (roleIdx + 1) % roles.length;
            delay = 350;
        }
        window.setTimeout(runTyping, delay);
    }
    runTyping();

    /* ==================================================================
       6. HERO BANNER CONSTELLATION CANVAS
       ================================================================== */
    const bannerCanvas = document.getElementById("banner-canvas") as HTMLCanvasElement | null;
    if (bannerCanvas) {
        const ctx = bannerCanvas.getContext("2d");
        if (ctx) {
            let nodes: BannerNode[] = [];

            const resizeBanner = (): void => {
                const rect = bannerCanvas.getBoundingClientRect();
                bannerCanvas.width = rect.width;
                bannerCanvas.height = rect.height;
                nodes = Array.from({ length: 28 }, (): BannerNode => ({
                    x: Math.random() * bannerCanvas.width,
                    y: Math.random() * bannerCanvas.height,
                    vx: (Math.random() - 0.5) * 0.55,
                    vy: (Math.random() - 0.5) * 0.55,
                    r: Math.random() * 2 + 1
                }));
            };

            resizeBanner();
            window.addEventListener("resize", resizeBanner);

            const drawBanner = (): void => {
                ctx.clearRect(0, 0, bannerCanvas.width, bannerCanvas.height);
                for (let i = 0; i < nodes.length; i++) {
                    const n = nodes[i];
                    n.x += n.vx;
                    n.y += n.vy;
                    if (n.x < 0 || n.x > bannerCanvas.width) n.vx *= -1;
                    if (n.y < 0 || n.y > bannerCanvas.height) n.vy *= -1;

                    ctx.fillStyle = "rgba(186, 230, 253, 0.78)";
                    ctx.beginPath();
                    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
                    ctx.fill();

                    for (let j = i + 1; j < nodes.length; j++) {
                        const m = nodes[j];
                        const dist = Math.hypot(n.x - m.x, n.y - m.y);
                        if (dist < 105) {
                            ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - dist / 105) * 0.35})`;
                            ctx.lineWidth = 1;
                            ctx.beginPath();
                            ctx.moveTo(n.x, n.y);
                            ctx.lineTo(m.x, m.y);
                            ctx.stroke();
                        }
                    }
                }
                requestAnimationFrame(drawBanner);
            };
            drawBanner();
        }
    }

    /* ==================================================================
       7. PROJECT CARD TAP SUPPORT ON TOUCH DEVICES
       ================================================================== */
    document.querySelectorAll<HTMLElement>(".projects__card").forEach((card) => {
        card.addEventListener("click", (e: MouseEvent) => {
            const target = e.target as HTMLElement | null;
            if (target?.closest("a")) return;
            const wasOpen = card.classList.contains("is-open");
            document
                .querySelectorAll<HTMLElement>(".projects__card.is-open")
                .forEach((openCard) => openCard.classList.remove("is-open"));
            if (!wasOpen) card.classList.add("is-open");
        });
    });

    /* ==================================================================
       8. AUTO-HIDE FLOATING BOTTOM NAVBAR + SCROLL SPY
       ================================================================== */
    const bottomMenu = document.getElementById("bottomMenu");
    const menuHideBtn = document.getElementById("menuHideBtn");
    const menuShowBtn = document.getElementById("menuShowBtn");
    let menuTimeout: number | undefined;
    let isHoveringMenu = false;

    function showMenu(): void {
        bottomMenu?.classList.remove("hide");
        menuShowBtn?.classList.remove("active");
        menuHideBtn?.classList.toggle("show", window.scrollY > 20);
    }

    function hideMenu(): void {
        if (window.scrollY > 20 && !isHoveringMenu) {
            bottomMenu?.classList.add("hide");
            menuHideBtn?.classList.remove("show");
            menuShowBtn?.classList.add("active");
        }
    }

    window.addEventListener(
        "scroll",
        () => {
            showMenu();
            if (!isHoveringMenu) {
                window.clearTimeout(menuTimeout);
                menuTimeout = window.setTimeout(hideMenu, 2600);
            }

            const scrollY = window.scrollY;
            document.querySelectorAll<HTMLElement>("main section[id]").forEach((sec) => {
                const top = sec.offsetTop - 160;
                const height = sec.offsetHeight;
                const id = sec.getAttribute("id");
                if (!id) return;
                const link = document.querySelector<HTMLAnchorElement>(`.nav__menu a[href="#${id}"]`);
                link?.classList.toggle("active-link", scrollY >= top && scrollY < top + height);
            });
        },
        { passive: true }
    );

    bottomMenu?.addEventListener("mouseenter", () => {
        isHoveringMenu = true;
        window.clearTimeout(menuTimeout);
        if (window.scrollY > 20) menuHideBtn?.classList.add("show");
    });

    bottomMenu?.addEventListener("mouseleave", () => {
        isHoveringMenu = false;
        if (window.scrollY > 20) {
            window.clearTimeout(menuTimeout);
            menuTimeout = window.setTimeout(hideMenu, 2200);
        }
    });

    menuHideBtn?.addEventListener("click", () => {
        isHoveringMenu = false;
        bottomMenu?.classList.add("hide");
        menuHideBtn.classList.remove("show");
        menuShowBtn?.classList.add("active");
    });

    menuShowBtn?.addEventListener("click", () => {
        showMenu();
        window.clearTimeout(menuTimeout);
        menuTimeout = window.setTimeout(hideMenu, 2600);
    });

    /* ==================================================================
       9. NATIVE <dialog> CERTIFICATE MODAL + LIGHT-DISMISS FALLBACK
       ================================================================== */
    const certDialog = document.getElementById("certDialog") as HTMLDialogElement | null;
    const popupImage = document.getElementById("popupImage") as HTMLImageElement | null;
    const popupTitle = document.getElementById("popupTitle");
    const popupIssuer = document.getElementById("popupIssuer");
    const popupDate = document.getElementById("popupDate");
    const popupCloseBtn = document.getElementById("popupCloseBtn");
    const popupPrevBtn = document.getElementById("popupPrevBtn");
    const popupNextBtn = document.getElementById("popupNextBtn");
    const certButtons = Array.from(document.querySelectorAll<HTMLButtonElement>(".certificate__item"));
    let currentCertIndex = 0;

    function renderCertModal(index: number): void {
        if (!certButtons.length) return;
        currentCertIndex = (index + certButtons.length) % certButtons.length;
        const item = certButtons[currentCertIndex];
        const titleText = item.querySelector(".certificate__title")?.textContent ?? "";
        const issuerText = item.querySelector(".certificate__issuer")?.textContent ?? "";
        const dateText = item.querySelector(".certificate__date")?.textContent ?? "";

        if (popupImage) {
            popupImage.src = item.dataset.img ?? "";
            popupImage.alt = titleText;
        }
        if (popupTitle) popupTitle.textContent = titleText;
        if (popupIssuer) popupIssuer.textContent = issuerText;
        if (popupDate) popupDate.textContent = dateText;
    }

    certButtons.forEach((btn, idx) => {
        btn.addEventListener("click", () => {
            playClickTone(560);
            renderCertModal(idx);
            certDialog?.showModal();
        });
    });

    popupCloseBtn?.addEventListener("click", () => certDialog?.close());
    popupPrevBtn?.addEventListener("click", () => renderCertModal(currentCertIndex - 1));
    popupNextBtn?.addEventListener("click", () => renderCertModal(currentCertIndex + 1));

    certDialog?.addEventListener("keydown", (e: KeyboardEvent) => {
        if (e.key === "ArrowLeft") renderCertModal(currentCertIndex - 1);
        else if (e.key === "ArrowRight") renderCertModal(currentCertIndex + 1);
    });

    if (certDialog && !("closedBy" in HTMLDialogElement.prototype)) {
        const isOutside = (e: PointerEvent, dialog: HTMLDialogElement): boolean => {
            const r = dialog.getBoundingClientRect();
            return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        let pressedOutside = false;
        certDialog.addEventListener("pointerdown", (e: PointerEvent) => {
            pressedOutside = isOutside(e, certDialog);
        });
        certDialog.addEventListener("pointerup", (e: PointerEvent) => {
            if (pressedOutside && isOutside(e, certDialog)) certDialog.close();
        });
    }

    /* ==================================================================
       10. MULTI-LANGUAGE STATE (DEFAULT EN -> TOGGLE VI/EN)
       ================================================================== */
    let currentLang: LanguageCode = "en";
    const languageBtn = document.getElementById("languageBtn");
    const langLabel = document.getElementById("langLabel");

    function isTranslationKey(key: string): key is TranslationKey {
        return key in translations.en;
    }

    function applyLanguage(lang: LanguageCode, silent = false): void {
        currentLang = lang;
        document.documentElement.lang = lang;
        document.title = lang === "vi" ? "Nguyễn Nhật Long - PROFILE" : "Nguyen Nhat Long - PROFILE";
        languageBtn?.classList.toggle("vi", lang === "vi");
        if (langLabel) langLabel.textContent = lang === "vi" ? "VN" : "EN";
        const dict = translations[lang];

        document.querySelectorAll<Element>("[data-i18n]").forEach((el) => {
            const key = el.getAttribute("data-i18n");
            if (!key || !isTranslationKey(key)) return;
            if (el instanceof SVGElement) {
                el.textContent = dict[key];
            } else {
                el.innerHTML = dict[key];
            }
        });

        document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[data-i18n-placeholder]").forEach((el) => {
            const key = el.getAttribute("data-i18n-placeholder");
            if (key && isTranslationKey(key)) {
                el.placeholder = dict[key];
            }
        });

        try {
            localStorage.setItem("portfolioLang", lang);
        } catch {
            // Storage unavailable
        }
        if (!silent) {
            playClickTone(600);
            showToast(lang === "vi" ? "Đã chuyển sang Tiếng Việt" : "Switched to English");
        }
    }

    languageBtn?.addEventListener("click", () => {
        applyLanguage(currentLang === "en" ? "vi" : "en");
    });

    try {
        const savedLang = localStorage.getItem("portfolioLang");
        if (savedLang === "vi") applyLanguage("vi", true);
        else applyLanguage("en", true);
    } catch {
        applyLanguage("en", true);
    }

    /* ==================================================================
       11. CONTACT FORM
       ================================================================== */
    const contactForm = document.getElementById("contact-form") as HTMLFormElement | null;
    contactForm?.addEventListener("submit", (e: SubmitEvent) => {
        e.preventDefault();
        const nameInput = document.getElementById("name") as HTMLInputElement | null;
        const emailInput = document.getElementById("email") as HTMLInputElement | null;
        const msgInput = document.getElementById("message") as HTMLTextAreaElement | null;

        const name = nameInput?.value.trim() ?? "";
        const email = emailInput?.value.trim() ?? "";
        const msg = msgInput?.value.trim() ?? "";

        const subject = encodeURIComponent(`[Portfolio Contact] ${name}`);
        const body = encodeURIComponent(
            currentLang === "vi"
                ? `Họ tên: ${name}\nEmail: ${email}\n\nNội dung:\n${msg}`
                : `Name: ${name}\nEmail: ${email}\n\nMessage:\n${msg}`
        );
        window.location.href = `mailto:longrcb01@gmail.com?subject=${subject}&body=${body}`;
        showToast(currentLang === "vi" ? "Đang mở ứng dụng email để gửi tin nhắn!" : "Opening your email client!");
        contactForm.reset();
    });

    /* ==================================================================
       12. FLOATING AI CHATBOT (HUGGING FACE QWEN2.5 + SMART FALLBACK)
       ================================================================== */
    const chatbotToggler = document.getElementById("chatbot-toggler");
    const closeChatbot = document.getElementById("close-chatbot");
    const chatBody = document.getElementById("chatBody");
    const chatForm = document.getElementById("chatForm") as HTMLFormElement | null;
    const chatInput = document.getElementById("chatInput") as HTMLInputElement | null;

    const HF_TOKEN = "hf_CbnEBMcoUhCzArYPBB1wyQoLqipLsggFiO";
    const API_URL = "https://api-inference.huggingface.co/models/Qwen/Qwen2.5-Coder-32B-Instruct";
    const contextPrompt = `
        You are an AI assistant for Nguyen Nhat Long (longrcb05).
        Profile:
        - Name: Nguyen Nhat Long, Fullstack Developer & Software Engineering student at Duy Tan University (2023 - Present).
        - High School: Phan Dinh Phung High School (2020 - 2023).
        - Skills (GitHub @longrcb05): TypeScript (56%), JavaScript (24%), Python (8%), Java (5%), HTML/CSS (4%), Tailwind CSS, Node.js, PHP, C/C++, Dart/Flutter, Git/GitHub.
        - Projects: DriveLinker (Fleet Management SaaS - https://drive-linker-update.vercel.app), DriverLinkerAI (YOLOv8 & MediaPipe AI Engine - https://huggingface.co/spaces/longrcb05/drivelinker-ai), Hai Ha Bus Website (https://xehaihaqb.vercel.app), Module iOS (https://moduleios.vercel.app).
        - Certificates: Gemini Certified Student (Google for Education, 2025), AI & LLMs for Network Engineers AI4NE (Cisco, 2026).
        - Contact: longrcb01@gmail.com, Phone: 0886557205, GitHub: github.com/longrcb05.
        Answer politely, concisely, in the user's language (Vietnamese or English).
    `;

    const botSvg = `<svg class="bot-avatar" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" aria-hidden="true"><path d="M738.3 287.6H285.7c-59 0-106.8 47.8-106.8 106.8v303.1c0 59 47.8 106.8 106.8 106.8h81.5v111.1c0 .7.8 1.1 1.4.7l166.9-110.6 41.8-.8h117.4l43.6-.4c59 0 106.8-47.8 106.8-106.8V394.5c0-59-47.8-106.9-106.8-106.9zM351.7 448.2c0-29.5 23.9-53.5 53.5-53.5s53.5 23.9 53.5 53.5-23.9 53.5-53.5 53.5-53.5-23.9-53.5-53.5zm157.9 267.1c-67.8 0-123.8-47.5-132.3-109h264.6c-8.6 61.5-64.5 109-132.3 109zm110-213.7c-29.5 0-53.5-23.9-53.5-53.5s23.9-53.5 53.5-53.5 53.5 23.9 53.5 53.5-23.9 53.5-53.5 53.5zM867.2 644.5V453.1h26.5c19.4 0 35.1 15.7 35.1 35.1v121.1c0 19.4-15.7 35.1-35.1 35.1h-26.5zM95.2 609.4V488.2c0-19.4 15.7-35.1 35.1-35.1h26.5v191.3h-26.5c-19.4 0-35.1-15.7-35.1-35.1zM561.5 149.6c0 23.4-15.6 43.3-36.9 49.7v44.9h-30v-44.9c-21.4-6.5-36.9-26.3-36.9-49.7 0-28.6 23.3-51.9 51.9-51.9s51.9 23.3 51.9 51.9z"/></svg>`;

    chatbotToggler?.addEventListener("click", () => {
        playClickTone(520);
        document.body.classList.toggle("show-chatbot");
        if (document.body.classList.contains("show-chatbot")) chatInput?.focus();
    });

    closeChatbot?.addEventListener("click", () => {
        document.body.classList.remove("show-chatbot");
    });

    function getTimeStr(): string {
        return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }

    function appendChatMessage(content: string, isUser = false): HTMLDivElement | null {
        if (!chatBody) return null;
        const wrapper = document.createElement("div");
        wrapper.className = `message ${isUser ? "user-message" : "bot-message"}`;
        wrapper.innerHTML = isUser
            ? `<div class="message-text"><p></p><span class="message-time">${getTimeStr()}</span></div>`
            : `${botSvg}<div class="message-text"><p></p><span class="message-time">${getTimeStr()}</span></div>`;
        const p = wrapper.querySelector("p");
        if (p) {
            if (isUser) p.textContent = content;
            else p.innerHTML = content;
        }
        chatBody.appendChild(wrapper);
        chatBody.scrollTop = chatBody.scrollHeight;
        return wrapper;
    }

    function localSmartReply(query: string): string {
        const q = query.toLowerCase();
        if (q.includes("trường") || q.includes("học") || q.includes("edu") || q.includes("study") || q.includes("university")) {
            return currentLang === "vi"
                ? "Long hiện là sinh viên chuyên ngành <b>Kỹ thuật Phần mềm</b> tại <b>Đại học Duy Tân (DTU)</b> (2023 - Nay). Trước đó Long học tại Trường THPT Phan Đình Phùng."
                : "Long is studying <b>Software Engineering</b> at <b>Duy Tan University (DTU)</b> (2023 - Present).";
        }
        if (q.includes("kỹ năng") || q.includes("skill") || q.includes("ngôn ngữ")) {
            return currentLang === "vi"
                ? "Theo thống kê GitHub @longrcb05, các ngôn ngữ & công nghệ nổi bật của Long gồm: <b>TypeScript (56%)</b>, <b>JavaScript (24%)</b>, <b>Python (8%)</b>, <b>Java (5%)</b>, <b>HTML/CSS (4%)</b>, cùng <b>Tailwind CSS, Node.js, PHP, C/C++, Dart/Flutter</b> và <b>Git/GitHub</b>."
                : "Synced from GitHub @longrcb05, Long's top skills include <b>TypeScript (56%)</b>, <b>JavaScript (24%)</b>, <b>Python (8%)</b>, <b>Java (5%)</b>, <b>HTML/CSS (4%)</b>, plus <b>Tailwind CSS, Node.js, PHP, C/C++, Dart/Flutter</b>, and <b>Git/GitHub</b>.";
        }
        if (q.includes("dự án") || q.includes("project")) {
            return currentLang === "vi"
                ? "Long có 4 dự án tiêu biểu đã deploy: <b>DriveLinker</b> (SaaS quản lý đội xe & AI), <b>DriverLinkerAI</b> (AI cảnh báo ngủ gật YOLOv8), <b>Website Nhà Xe Hải Hà</b> và <b>Module iOS</b>. Bạn có thể bấm trực tiếp vào từng thẻ dự án để trải nghiệm!"
                : "Long's 4 live projects include <b>DriveLinker</b> (Fleet AI SaaS), <b>DriverLinkerAI</b> (YOLOv8 Drowsiness AI), <b>Hai Ha Bus Website</b>, and <b>Module iOS</b>. Click any project card to open its live demo!";
        }
        if (q.includes("liên hệ") || q.includes("contact") || q.includes("email") || q.includes("sđt")) {
            return currentLang === "vi"
                ? "Bạn có thể liên hệ Long qua Email: <b>longrcb01@gmail.com</b>, SĐT/Zalo: <b>0886557205</b> hoặc GitHub <b>@longrcb05</b>."
                : "Reach Long via Email: <b>longrcb01@gmail.com</b>, Phone: <b>0886557205</b>, or GitHub <b>@longrcb05</b>.";
        }
        if (q.includes("chứng chỉ") || q.includes("cert")) {
            return currentLang === "vi"
                ? "Long đã đạt 2 chứng chỉ quốc tế: <b>Gemini Certified Student</b> (Google for Education, 2025) và <b>AI4NE</b> (Cisco Networking Academy, 2026)."
                : "Long earned <b>Gemini Certified Student</b> (Google, 2025) and <b>AI4NE</b> (Cisco, 2026).";
        }
        return currentLang === "vi"
            ? "Mình là trợ lý ảo của <b>Nguyễn Nhật Long</b> (Fullstack Developer - ĐH Duy Tân). Bạn có thể hỏi mình về <b>học vấn</b>, <b>kỹ năng</b>, <b>dự án</b>, <b>chứng chỉ</b> hoặc <b>liên hệ</b> nhé!"
            : "I'm <b>Nguyen Nhat Long</b>'s assistant (Fullstack Developer - DTU). Feel free to ask about Long's <b>education</b>, <b>skills</b>, <b>projects</b>, <b>certificates</b>, or <b>contact info</b>!";
    }

    async function handleUserMessage(text: string): Promise<void> {
        const msg = text.trim();
        if (!msg || !chatBody) return;
        appendChatMessage(msg, true);
        if (chatInput) chatInput.value = "";

        const thinkingEl = document.createElement("div");
        thinkingEl.className = "message bot-message";
        thinkingEl.innerHTML = `${botSvg}<div class="message-text"><div class="thinking-indicator"><span class="dot"></span><span class="dot"></span><span class="dot"></span></div></div>`;
        chatBody.appendChild(thinkingEl);
        chatBody.scrollTop = chatBody.scrollHeight;

        try {
            const prompt = `<|im_start|>system\n${contextPrompt}<|im_end|>\n<|im_start|>user\n${msg}<|im_end|>\n<|im_start|>assistant\n`;
            const res = await fetch(API_URL, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${HF_TOKEN}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    inputs: prompt,
                    parameters: { return_full_text: false, max_new_tokens: 350, temperature: 0.7 }
                })
            });
            const data = (await res.json()) as HuggingFaceApiResponse;
            thinkingEl.remove();
            if (Array.isArray(data) && data[0]?.generated_text) {
                const safeHtml = data[0].generated_text
                    .replace(/&/g, "&amp;")
                    .replace(/</g, "&lt;")
                    .replace(/>/g, "&gt;")
                    .replace(/\n/g, "<br>")
                    .replace(/\*\*(.*?)\*\*/g, "<b>$1</b>");
                appendChatMessage(safeHtml, false);
            } else {
                appendChatMessage(localSmartReply(msg), false);
            }
        } catch {
            thinkingEl.remove();
            appendChatMessage(localSmartReply(msg), false);
        }
    }

    chatForm?.addEventListener("submit", (e: SubmitEvent) => {
        e.preventDefault();
        if (chatInput) void handleUserMessage(chatInput.value);
    });

    document.querySelectorAll<HTMLButtonElement>(".chat-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
            const promptText = currentLang === "vi" ? chip.dataset.promptVi : chip.dataset.promptEn;
            if (promptText) void handleUserMessage(promptText);
        });
    });
});
