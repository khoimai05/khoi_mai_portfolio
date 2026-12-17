// ─── Theme Toggle ─────────────────────────────────────────────────────────────

(function () {
    const STORAGE_KEY = 'theme';
    const saved = localStorage.getItem(STORAGE_KEY);

    function applyTheme(isLight) {
        document.body.classList.toggle('light-mode', isLight);
        const sun = document.querySelector('#theme-toggle .icon-sun');
        const moon = document.querySelector('#theme-toggle .icon-moon');
        if (sun) sun.style.display = isLight ? 'none' : 'block';
        if (moon) moon.style.display = isLight ? 'block' : 'none';
    }

    // Apply immediately on load (before paint) to avoid flicker
    if (saved === 'light') {
        document.body.classList.add('light-mode');
    }

    document.addEventListener('DOMContentLoaded', () => {
        const btn = document.getElementById('theme-toggle');
        if (!btn) return;

        // Sync icons once DOM is ready
        applyTheme(document.body.classList.contains('light-mode'));

        btn.addEventListener('click', () => {
            const willBeLight = !document.body.classList.contains('light-mode');
            applyTheme(willBeLight);
            localStorage.setItem(STORAGE_KEY, willBeLight ? 'light' : 'dark');
        });
    });
})();

// ─────────────────────────────────────────────────────────────────────────────

// ─── Boot Sequence ───────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
    const bootScreen = document.getElementById('boot-screen');
    const bootText = document.getElementById('boot-text');
    if (!bootScreen || !bootText) {
        // If no boot screen, make sure scrolling is enabled
        document.body.style.overflow = '';
        return;
    }

    // If the user has already seen the boot screen in this session, skip it entirely
    if (sessionStorage.getItem('hasBooted')) {
        bootScreen.remove();
        document.body.style.overflow = '';
        return;
    }

    // Prevents scroll while booting
    document.body.style.overflow = 'hidden';

    // Scroll to top on load so the boot screen covers everything properly
    window.scrollTo(0, 0);

    let lines = [
        { text: "> Loading weights...", speed: 4, delay: 20 },
        { text: "> Establishing DB connection... [OK]", speed: 4, delay: 90 },
        { text: "> Initializing Khoi_Mai_Portfolio... [READY]", speed: 4, delay: 60 }
    ];

    // Holiday edition: Dec 1 – Jan 2, then it falls back to the KM logo on its own
    const now = new Date();
    const isHoliday = now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 2);
    if (isHoliday) {
        lines = setupHolidayBoot(bootScreen, now);
    }

    let currentLineIndex = 0;

    function animateProgressBar(onComplete) {
        const BLOCKS = 20;
        const DURATION = 360; // ms to fill the full bar
        const STEP = DURATION / BLOCKS;

        const barDiv = document.createElement('div');
        barDiv.style.marginTop = '4px';
        bootText.appendChild(barDiv);

        let filled = 0;

        function tick() {
            const done = '█'.repeat(filled);
            const empty = '░'.repeat(BLOCKS - filled);
            const pct = Math.round((filled / BLOCKS) * 100);
            barDiv.textContent = `[${done}${empty}] ${pct}%`;

            if (filled < BLOCKS) {
                filled++;
                setTimeout(tick, STEP);
            } else {
                setTimeout(onComplete, 120);
            }
        }

        tick();
    }

    let finished = false;
    function finishBoot() {
        if (finished) return;
        finished = true;
        ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => window.removeEventListener(ev, finishBoot));
        bootScreen.classList.add('hidden');
        document.body.style.overflow = '';
        sessionStorage.setItem('hasBooted', 'true');
        setTimeout(() => bootScreen.remove(), 1200);
    }

    function processLine() {
        if (currentLineIndex >= lines.length) {
            animateProgressBar(finishBoot);
            return;
        }

        const lineData = lines[currentLineIndex];
        const lineDiv = document.createElement('div');
        lineDiv.style.marginBottom = '6px';
        bootText.appendChild(lineDiv);

        let charIndex = 0;

        function typeChar() {
            if (charIndex < lineData.text.length) {
                lineDiv.textContent += lineData.text.charAt(charIndex);
                charIndex++;
                setTimeout(typeChar, lineData.speed + Math.random() * 2);
            } else {
                currentLineIndex++;
                setTimeout(processLine, lineData.delay);
            }
        }

        typeChar();
    }

    // anyone in a hurry can skip it: any click, key, scroll or tap
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => window.addEventListener(ev, finishBoot, { passive: true }));

    setTimeout(processLine, 20);
});

function setupHolidayBoot(bootScreen, now) {
    const HOLIDAY_BANNER = "██╗  ██╗ █████╗ ██████╗ ██████╗ ██╗   ██╗\n██║  ██║██╔══██╗██╔══██╗██╔══██╗╚██╗ ██╔╝\n███████║███████║██████╔╝██████╔╝ ╚████╔╝\n██╔══██║██╔══██║██╔═══╝ ██╔═══╝   ╚██╔╝\n██║  ██║██║  ██║██║     ██║        ██║\n╚═╝  ╚═╝╚═╝  ╚═╝╚═╝     ╚═╝        ╚═╝\n\n██╗  ██╗ ██████╗ ██╗     ██╗██████╗  █████╗ ██╗   ██╗███████╗\n██║  ██║██╔═══██╗██║     ██║██╔══██╗██╔══██╗╚██╗ ██╔╝██╔════╝\n███████║██║   ██║██║     ██║██║  ██║███████║ ╚████╔╝ ███████╗\n██╔══██║██║   ██║██║     ██║██║  ██║██╔══██║  ╚██╔╝  ╚════██║\n██║  ██║╚██████╔╝███████╗██║██████╔╝██║  ██║   ██║   ███████║\n╚═╝  ╚═╝ ╚═════╝ ╚══════╝╚═╝╚═════╝ ╚═╝  ╚═╝   ╚═╝   ╚══════╝";
    const SLEIGH = "      __.--*           \\|/         \\|/         \\|/         \\|/ \n     /____\\    ~~  _____(o>~~  _____(o>~~  _____(o>~~  _____(o@\n    ( o  o )      (_____ /    (_____ /    (_____ /    (_____ / \n \\__ \\ ~~ / __/    /\\  /\\      /\\  /\\      /\\  /\\      /\\  /\\  \n  \\__\\____/__/                                                 \n   ~~======~~                                                  ";
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    bootScreen.classList.add('holiday');

    const ascii = document.getElementById('boot-ascii');
    if (ascii) ascii.textContent = HOLIDAY_BANNER;
    const sub = document.getElementById('boot-ascii-sub');
    const nextYear = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
    if (sub) sub.textContent = `season's greetings from khoi · see you in ${nextYear}`;
    bootScreen.classList.add('holiday-ready');

    // Santa + reindeer flying across the screen. Colour Santa's hat and Rudolph's nose.
    const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const rows = SLEIGH.split('\n').map((row, i) => {
        let h = esc(row);
        if (i === 0) h = h.replace('__.--', '<span class="hol-red">__.--</span>').replace('*', '<span class="hol-white">*</span>');
        if (i === 1) h = h.replace('/____\\', '<span class="hol-red">/____\\</span>');
        return h.replace('@', '<span class="hol-nose">@</span>');
    });
    const sleigh = document.createElement('pre');
    sleigh.className = 'boot-sleigh' + (reduceMotion ? ' still' : '');
    sleigh.setAttribute('aria-hidden', 'true');
    sleigh.innerHTML = rows.join('\n');
    bootScreen.appendChild(sleigh);

    // Falling snow
    if (!reduceMotion) {
        const canvas = document.createElement('canvas');
        canvas.className = 'boot-snow';
        bootScreen.appendChild(canvas);
        const ctx = canvas.getContext('2d');
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const resize = () => {
            canvas.width = innerWidth * dpr;
            canvas.height = innerHeight * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        resize();
        const flakes = Array.from({ length: Math.round(innerWidth / 9) }, () => ({
            x: Math.random() * innerWidth,
            y: Math.random() * innerHeight,
            r: Math.random() * 1.6 + 0.4,
            vy: Math.random() * 0.8 + 0.4,
            drift: Math.random() * Math.PI * 2,
        }));
        (function snow() {
            if (!canvas.isConnected) return;   // boot screen removed → stop
            ctx.clearRect(0, 0, innerWidth, innerHeight);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
            for (const f of flakes) {
                f.y += f.vy;
                f.drift += 0.01;
                f.x += Math.sin(f.drift) * 0.3;
                if (f.y > innerHeight + 4) { f.y = -4; f.x = Math.random() * innerWidth; }
                ctx.beginPath();
                ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
                ctx.fill();
            }
            requestAnimationFrame(snow);
        })();
    }

    return [
        { text: "> Checking the list twice... [OK]", speed: 4, delay: 30 },
        { text: "> Harnessing reindeer... [4/4]", speed: 4, delay: 90 },
        { text: "> Initializing Khoi_Mai_Portfolio... [READY]", speed: 4, delay: 60 }
    ];
}

// ─────────────────────────────────────────────────────────────────────────────

const myWorkLink = document.getElementById('my-work-link');
const workExperienceSection = document.getElementById('work-experience-section');
if (myWorkLink && workExperienceSection) {
    myWorkLink.addEventListener('click', (e) => {
        e.preventDefault();
        workExperienceSection.scrollIntoView({ behavior: 'smooth' });
    });
}

// Scroll animation for project cards (all appear together per section)
const projectsContainers = document.querySelectorAll('.projects-container');

const observerOptions = {
    threshold: 0,
    rootMargin: '0px 0px -50px 0px'
};

const observer = new IntersectionObserver(function (entries) {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            const cards = entry.target.querySelectorAll('.project-card');
            cards.forEach(card => card.classList.add('visible'));
        }
    });
}, observerOptions);

projectsContainers.forEach(container => observer.observe(container));

// ─── Notebook polish: syntax highlight + execution ────────────────────────────
(function notebookPolish() {
    const KNOWN_VARS = ['experience_df', 'projects_df', 'khoi'];

    function escHtml(s) {
        return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function highlight(code) {
        const re = /(\s+)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|(==|!=|>=|<=)|([.\[\]()=,:])/g;
        let out = '';
        let prev = '';
        let m;
        while ((m = re.exec(code)) !== null) {
            if (m[1]) { out += m[1]; continue; }
            if (m[2]) { out += `<span class="tok-str">${escHtml(m[2])}</span>`; prev = 'str'; continue; }
            if (m[3]) { out += `<span class="tok-num">${m[3]}</span>`; prev = 'num'; continue; }
            if (m[4]) {
                let cls = 'tok-name';
                if (prev === '.') cls = 'tok-attr';
                else if (KNOWN_VARS.includes(m[4])) cls = 'tok-var';
                out += `<span class="${cls}">${m[4]}</span>`;
                prev = 'name';
                continue;
            }
            if (m[5]) { out += `<span class="tok-op">${escHtml(m[5])}</span>`; prev = 'op'; continue; }
            if (m[6]) { out += `<span class="tok-punct">${escHtml(m[6])}</span>`; prev = m[6]; continue; }
        }
        return out;
    }

    document.querySelectorAll('.nb-cell pre code').forEach((code) => {
        code.removeAttribute('style');
        code.innerHTML = highlight(code.textContent);
    });

    const wrappers = document.querySelectorAll('.nb-cell-wrapper');
    wrappers.forEach((w) => {
        const inPrompt = w.querySelector('.nb-cell:not(.nb-output) .nb-prompt');
        if (!inPrompt) return;
        const num = (inPrompt.textContent.match(/\d+/) || ['1'])[0];
        w.dataset.cellNum = num;
        inPrompt.textContent = 'In [ ]:';
    });

    const ranObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const w = entry.target;
            ranObserver.unobserve(w);
            const inPrompt = w.querySelector('.nb-cell:not(.nb-output) .nb-prompt');
            const num = w.dataset.cellNum || '1';
            const idx = Array.prototype.indexOf.call(w.parentElement.children, w);
            const delay = idx * 130;
            setTimeout(() => {
                if (inPrompt) inPrompt.textContent = 'In [*]:';
                setTimeout(() => {
                    if (inPrompt) inPrompt.textContent = `In [${num}]:`;
                    w.classList.add('nb-ran');
                }, 300);
            }, delay);
        });
    }, { threshold: 0.2 });

    wrappers.forEach((w) => ranObserver.observe(w));
})();

// Data Grid Background Effect
const canvas = document.createElement('canvas');
canvas.id = 'constellation-canvas';
document.body.appendChild(canvas);

const ctx = canvas.getContext('2d');
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

const gridSpacing = 60;
const dotRadius = 1.5;
const mouseRadius = 180;
const tickLen = 4;
let mouse = { x: null, y: null };

// Scatter data points that drift slowly
const scatterPoints = [];
const scatterCount = 25;

function seedRandom(seed) {
    let s = seed;
    return function () {
        s = (s * 16807 + 0) % 2147483647;
        return s / 2147483647;
    };
}

function initScatterPoints() {
    scatterPoints.length = 0;
    const rng = seedRandom(42);
    for (let i = 0; i < scatterCount; i++) {
        scatterPoints.push({
            x: rng() * canvas.width,
            y: rng() * canvas.height,
            baseRadius: 2 + rng() * 2.5,
            vx: (rng() - 0.5) * 0.15,
            vy: (rng() - 0.5) * 0.15,
            opacity: 0.08 + rng() * 0.12,
        });
    }
}

initScatterPoints();

function drawGrid() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const cols = Math.ceil(canvas.width / gridSpacing) + 1;
    const rows = Math.ceil(canvas.height / gridSpacing) + 1;

    // Grid lines
    for (let i = 0; i < cols; i++) {
        const x = i * gridSpacing;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.strokeStyle = 'rgba(207, 185, 145, 0.04)';
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    for (let j = 0; j < rows; j++) {
        const y = j * gridSpacing;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.strokeStyle = 'rgba(207, 185, 145, 0.04)';
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    // Axis ticks along left edge and top edge
    ctx.strokeStyle = 'rgba(207, 185, 145, 0.12)';
    ctx.lineWidth = 1;
    for (let j = 0; j < rows; j++) {
        const y = j * gridSpacing;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(tickLen, y);
        ctx.stroke();
    }
    for (let i = 0; i < cols; i++) {
        const x = i * gridSpacing;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, tickLen);
        ctx.stroke();
    }

    // Grid intersection dots with mouse proximity glow
    for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
            const x = i * gridSpacing;
            const y = j * gridSpacing;

            let radius = dotRadius;
            let opacity = 0.15;

            if (mouse.x !== null && mouse.y !== null) {
                const dx = mouse.x - x;
                const dy = mouse.y - y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < mouseRadius) {
                    const proximity = 1 - dist / mouseRadius;
                    radius = dotRadius + proximity * 3;
                    opacity = 0.15 + proximity * 0.6;
                }
            }

            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(207, 185, 145, ${opacity})`;
            ctx.fill();
        }
    }

    // Floating scatter data points
    for (const pt of scatterPoints) {
        pt.x += pt.vx;
        pt.y += pt.vy;

        if (pt.x < 0 || pt.x > canvas.width) pt.vx *= -1;
        if (pt.y < 0 || pt.y > canvas.height) pt.vy *= -1;

        let r = pt.baseRadius;
        let o = pt.opacity;

        if (mouse.x !== null && mouse.y !== null) {
            const dx = mouse.x - pt.x;
            const dy = mouse.y - pt.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < mouseRadius) {
                const proximity = 1 - dist / mouseRadius;
                r += proximity * 3;
                o += proximity * 0.35;

                // Crosshair on nearby scatter points
                ctx.strokeStyle = `rgba(207, 185, 145, ${proximity * 0.2})`;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(pt.x - 8, pt.y);
                ctx.lineTo(pt.x + 8, pt.y);
                ctx.moveTo(pt.x, pt.y - 8);
                ctx.lineTo(pt.x, pt.y + 8);
                ctx.stroke();
            }
        }

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(207, 185, 145, ${o})`;
        ctx.fill();
    }

    // Coordinate readout near cursor
    if (mouse.x !== null && mouse.y !== null) {
        const gridX = (mouse.x / gridSpacing).toFixed(1);
        const gridY = (mouse.y / gridSpacing).toFixed(1);
        ctx.font = '10px "DM Sans", sans-serif';
        ctx.fillStyle = 'rgba(207, 185, 145, 0.25)';
        ctx.fillText(`(${gridX}, ${gridY})`, mouse.x + 14, mouse.y - 10);
    }

    requestAnimationFrame(drawGrid);
}

drawGrid();

if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.addEventListener('mousemove', (e) => {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
    });
}

window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    initScatterPoints();
});





// Scroll Reveal for Sections
const aboutSection = document.getElementById('about-section');
const skillsSection = document.getElementById('skills-section');
const sqlSection = document.getElementById('sql-section');
const projectsHackathonSection = document.getElementById('projects-hackathon-section');

const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('visible');
        }
    });
// threshold 0 + bottom margin: reveal when the section's top enters the screen.
// (A ratio threshold never fires for sections taller than a few screens, e.g. on phones.)
}, { threshold: 0, rootMargin: '0px 0px -12% 0px' });

if (aboutSection) {
    sectionObserver.observe(aboutSection);
}

if (skillsSection) {
    sectionObserver.observe(skillsSection);
}

if (sqlSection) {
    sectionObserver.observe(sqlSection);
}

if (workExperienceSection) {
    sectionObserver.observe(workExperienceSection);
}

if (projectsHackathonSection) {
    sectionObserver.observe(projectsHackathonSection);
}

// Progress Bar
const progressBar = document.createElement('div');
progressBar.id = 'progress-bar';
document.body.appendChild(progressBar);

window.addEventListener('scroll', () => {
    const windowHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    const scrolled = (window.scrollY / windowHeight) * 100;
    progressBar.style.width = scrolled + '%';
});

// --- New Visual Polish Interactions ---

// Custom Cursor
const cursorDot = document.getElementById('cursor-dot');
const cursorOutline = document.getElementById('cursor-outline');

if (cursorDot && cursorOutline) {
    // Only execute custom cursor logic on devices with a fine pointer (mouse/trackpad)
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
        window.addEventListener('mousemove', (e) => {
            const posX = e.clientX;
            const posY = e.clientY;

            cursorDot.style.left = `${posX}px`;
            cursorDot.style.top = `${posY}px`;

            cursorOutline.animate({
                left: `${posX}px`,
                top: `${posY}px`
            }, { duration: 500, fill: "forwards" });
        });

        // Add hover state for the viewfinder rotation
        const interactables = document.querySelectorAll('a, button, .magnetic-btn, .magnetic-card, .project-card');

        interactables.forEach(el => {
            el.addEventListener('mouseenter', () => {
                document.body.classList.add('hovering');
            });
            el.addEventListener('mouseleave', () => {
                document.body.classList.remove('hovering');
            });
        });
    }
}

// Smart Navbar
let lastScrollY = window.scrollY;
const navbar = document.querySelector('.navbar');

if (navbar) {
    window.addEventListener('scroll', () => {
        if (window.scrollY > lastScrollY && window.scrollY > 80) {
            navbar.classList.add('nav-hidden');
        } else {
            navbar.classList.remove('nav-hidden');
        }
        lastScrollY = window.scrollY;
    });
}

// ─── SQL Terminal ────────────────────────────────────────────────────────────

const SQL_DB = {
    experience: [
        {
            company: 'Tesla',
            role: 'MLE Intern',
            period: 'Jan 2027',
            location: 'Palo Alto, CA',
            highlight: 'Charging Data Modeling team'
        },
        {
            company: 'Uber Freight',
            role: 'Applied Science Intern',
            period: 'Sep 2026 – Dec 2026',
            location: 'Chicago, IL',
            highlight: 'Freight Pricing Applications: pricing and optimization models for the Brokerage Marketplace; forecasting and experimentation across SQL/Python pipelines for real-time freight pricing'
        },
        {
            company: 'Zotec Financial',
            role: 'Data Scientist Intern',
            period: 'Jun 2026 – Aug 2026',
            location: 'Carmel, IN',
            highlight: 'Automated Propensity To Pay retraining on AWS SageMaker — accelerating 13-day ML retraining cycles across 120M+ billing encounters; 5 production automation components across Dev/Staging/Prod'
        },
        {
            company: 'Antsomi',
            role: 'Data Scientist Intern',
            period: 'Jun 2025 – Aug 2025',
            location: 'Ho Chi Minh City, VN',
            highlight: 'XGBoost model (89% accuracy, 77% recall) on 3M+ Golden SpoonS interactions; BERT + K-Means product segmentation across 30K+ transactions'
        },
        {
            company: 'Algoverse',
            role: 'LLM Research Fellow',
            period: 'Jun 2025 – Aug 2025',
            location: 'Palo Alto, CA (Remote)',
            highlight: 'Built GPT-4o caption pipeline (50–500+ words); caption-augmented inputs caused 8% accuracy degradation benchmarking Qwen-2.5-7B and GPT-4o on OKVQA'
        },
        {
            company: 'OCB',
            role: 'Data Scientist Intern',
            period: 'May 2024 – Aug 2024',
            location: 'Ho Chi Minh City, VN',
            highlight: 'Pharmacy acquisition scoring model ranking 35K+ prospects across 20+ provinces; regex ETL across 30+ sources cut processing from 5 days to 3 hours'
        },
    ],
    skills: [
        { name: 'Python', category: 'language' },
        { name: 'SQL', category: 'language' },
        { name: 'R', category: 'language' },
        { name: 'Scikit-learn', category: 'library' },
        { name: 'XGBoost', category: 'library' },
        { name: 'TensorFlow', category: 'library' },
        { name: 'PyTorch', category: 'library' },
        { name: 'PySpark', category: 'library' },
        { name: 'Pandas', category: 'library' },
        { name: 'NumPy', category: 'library' },
        { name: 'Git', category: 'technology' },
        { name: 'Docker', category: 'technology' },
        { name: 'AWS', category: 'technology' },
        { name: 'Power BI', category: 'technology' },
        { name: 'dbt', category: 'technology' },
    ],
    projects: [
        { name: 'diSECt', type: 'RAG & RAG-to-SQL — 30% retrieval lift', status: 'live', link: 'https://alpha-encoder.vercel.app/' },
        { name: 'Elite Edge', type: 'NCAA analytics — 85% selection accuracy', status: 'Running', link: 'https://www.eliteedge.one/' },
        { name: 'Microsoft Hackathon', type: '2nd Place — OCB production chatbot', status: 'Vietnam National', link: 'https://www.linkedin.com/in/khoi-maix/' },
        { name: 'DS Playground', type: 'interactive DS tutorials', status: 'live', link: 'https://khoimai05.github.io/Data-Science-Playground/' },
    ],
};

function sqlParse(raw) {
    const q = raw.trim().replace(/\s+/g, ' ');

    // Supported: SELECT [DISTINCT] cols|COUNT(*) FROM table [WHERE col = 'val'] [ORDER BY col [ASC|DESC]] [LIMIT n]
    const m = q.match(
        /^SELECT\s+(DISTINCT\s+)?(.+?)\s+FROM\s+(\w+)(?:\s+WHERE\s+(\w+)\s*=\s*'([^']*)')?(?:\s+ORDER\s+BY\s+(\w+)(?:\s+(ASC|DESC))?)?(?:\s+LIMIT\s+(\d+))?$/i
    );
    if (!m) return { error: `-- syntax error. Supported: SELECT [DISTINCT] cols FROM table [WHERE col = 'val'] [ORDER BY col [ASC|DESC]] [LIMIT n]` };

    const [, distinctFlag, colsRaw, table, whereCol, whereVal, orderCol, orderDir, limitStr] = m;
    const tableName = table.toLowerCase();
    if (!SQL_DB[tableName]) return { error: `-- unknown table "${table}". Available: ${Object.keys(SQL_DB).join(', ')}` };

    const allCols = Object.keys(SQL_DB[tableName][0]);

    // COUNT(*)
    const isCount = /^COUNT\s*\(\s*\*\s*\)$/i.test(colsRaw.trim());

    let rows = [...SQL_DB[tableName]];

    // WHERE
    if (whereCol) {
        const col = whereCol.toLowerCase();
        if (!allCols.includes(col)) return { error: `-- unknown column "${whereCol}". Available: ${allCols.join(', ')}` };
        rows = rows.filter(r => {
            const v = r[col];
            return v !== undefined && String(v).toLowerCase().includes(whereVal.toLowerCase());
        });
    }

    // ORDER BY
    if (orderCol) {
        const col = orderCol.toLowerCase();
        if (!allCols.includes(col)) return { error: `-- unknown ORDER BY column "${orderCol}". Available: ${allCols.join(', ')}` };
        const dir = (orderDir || 'ASC').toUpperCase();
        rows.sort((a, b) => {
            const av = String(a[col] ?? '');
            const bv = String(b[col] ?? '');
            return dir === 'DESC' ? bv.localeCompare(av) : av.localeCompare(bv);
        });
    }

    // LIMIT
    if (limitStr) {
        rows = rows.slice(0, parseInt(limitStr, 10));
    }

    // COUNT(*) shortcut
    if (isCount) {
        return { cols: ['count(*)'], rows: [{ 'count(*)': rows.length }] };
    }

    const cols = colsRaw.trim() === '*' ? allCols : colsRaw.split(',').map(c => c.trim().toLowerCase());
    const invalidCols = cols.filter(c => !allCols.includes(c));
    if (invalidCols.length) return { error: `-- unknown column(s): ${invalidCols.join(', ')}. Available: ${allCols.join(', ')}` };

    // DISTINCT
    if (distinctFlag) {
        const seen = new Set();
        rows = rows.filter(r => {
            const key = cols.map(c => r[c]).join('||');
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    }

    return { cols, rows };
}

function sqlRender(result) {
    if (result.error) return `<div class="sql-error">${result.error}</div>`;
    if (result.rows.length === 0) return `<div class="sql-empty">-- 0 rows returned</div>`;

    const { cols, rows } = result;
    const widths = cols.map(c => Math.max(c.length, ...rows.map(r => String(r[c] ?? '').length)));

    const pad = (s, w) => String(s ?? '').padEnd(w);
    const topBorder = '┌' + widths.map(w => '─'.repeat(w + 2)).join('┬') + '┐';
    const header = '│' + cols.map((c, i) => ` ${pad(c, widths[i])} `).join('│') + '│';
    const divider = '├' + widths.map(w => '─'.repeat(w + 2)).join('┼') + '┤';
    const dataRows = rows.map(r => '│' + cols.map((c, i) => ` ${pad(r[c], widths[i])} `).join('│') + '│');
    const bottomBorder = '└' + widths.map(w => '─'.repeat(w + 2)).join('┴') + '┘';

    const lines = [topBorder, header, divider, ...dataRows, bottomBorder];
    const tableText = lines.join('\n');

    return `<pre class="sql-result-table">${tableText}</pre><div class="sql-rowcount">${rows.length} row${rows.length !== 1 ? 's' : ''}</div>`;
}

function sqlInit() {
    const terminal = document.getElementById('sql-terminal');
    if (!terminal) return;

    const output = terminal.querySelector('.sql-output');
    const chips = terminal.querySelectorAll('.sql-chip');
    
    let isTyping = false;

    function run(query) {
        if (!query.trim() || isTyping) return;
        isTyping = true;
        
        chips.forEach(c => c.classList.toggle('sql-chip-active', c.dataset.query === query));
        
        // Setup typing container
        output.innerHTML = `<div class="sql-echo">› <span class="sql-typing-text"></span><span class="boot-cursor">_</span></div>`;
        const typingText = output.querySelector('.sql-typing-text');
        
        let charIndex = 0;
        function typeChar() {
            if (charIndex < query.length) {
                typingText.textContent += query.charAt(charIndex);
                charIndex++;
                setTimeout(typeChar, 15 + Math.random() * 20); // Fast, variable typing
            } else {
                // Done typing, execute with a realistic pause
                setTimeout(() => {
                    const result = sqlParse(query);
                    const html = sqlRender(result);
                    output.innerHTML = `<div class="sql-echo">› ${query}</div>${html}`;
                    isTyping = false;
                }, 200); 
            }
        }
        
        typeChar();
    }

    chips.forEach(chip => {
        chip.addEventListener('click', () => run(chip.dataset.query));
    });
}

document.addEventListener('DOMContentLoaded', sqlInit);

// ─────────────────────────────────────────────────────────────────────────────

// Portrait Tilt Effect
const blobTilt = document.querySelector('.blob-tilt');

if (blobTilt && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const container = blobTilt.closest('#portfolio-header-image-container') || blobTilt.parentElement;

    container.addEventListener('mousemove', (e) => {
        const rect = container.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;

        const rotateX = (centerY - y) / 12;
        const rotateY = (x - centerX) / 12;

        blobTilt.style.transform = `perspective(800px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(1.02)`;
    });

    container.addEventListener('mouseleave', () => {
        blobTilt.style.transform = 'perspective(800px) rotateX(0) rotateY(0) scale(1)';
    });
}

// ─── GitHub Commit Graph ─────────────────────────────────────────────────────

function getGitHubTileClass(count) {
    return count >= 20
        ? 'github-level-4'
        : count >= 10
            ? 'github-level-3'
            : count >= 5
                ? 'github-level-2'
                : count >= 1
                    ? 'github-level-1'
                    : 'github-level-0';
}

function pinGitHubGraphRight() {
    const container = document.getElementById('github-commit-graph');
    if (!container) return;

    requestAnimationFrame(() => {
        container.scrollLeft = container.scrollWidth;
    });
}

function formatGitHubDate(dateString) {
    return new Date(dateString).toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
    });
}

function formatGitHubLabel(dateString) {
    return new Date(dateString).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
    });
}

function buildGitHubWeeks(days) {
    if (!days || !days.length) return [];

    const normalized = [...days]
        .map(day => ({
            date: day.date,
            contributionCount: day.count ?? day.contributionCount ?? 0,
            weekday: new Date(`${day.date}T00:00:00Z`).getUTCDay(),
        }))
        .sort((a, b) => new Date(a.date) - new Date(b.date));

    const weeks = [];
    let currentWeek = new Array(7).fill(null);

    for (let i = 0; i < normalized.length; i++) {
        const day = normalized[i];
        currentWeek[day.weekday] = day;

        const isLastDayOfWeek = day.weekday === 6;
        const isLastItem = i === normalized.length - 1;

        if (isLastDayOfWeek || isLastItem) {
            weeks.push(currentWeek);
            currentWeek = new Array(7).fill(null);
        }
    }

    return weeks;
}

async function initGitHubGraph() {
    const container = document.getElementById('github-commit-graph');
    if (!container) return;

    const username = 'khoimai05';
    const year = 'last';

    try {
        container.innerHTML = `<div class="github-graph-status">Loading contributions...</div>`;

        const res = await fetch(`https://github-contributions-api.jogruber.de/v4/${username}?y=${year}`);

        if (!res.ok) {
            throw new Error(`Request failed: ${res.status}`);
        }

        const data = await res.json();
        const contributions = data.contributions || [];
        const weeks = buildGitHubWeeks(contributions);

        if (!weeks.length) {
            container.innerHTML = `<div class="github-graph-status">No contributions found.</div>`;
            return;
        }

        const firstDay = contributions[0];
        const lastDay = contributions[contributions.length - 1];

        const weeksHtml = weeks.map((week, weekIndex) => {
            const daysHtml = week.map((day, dayIndex) => {
                if (!day) {
                    return `<div class="github-tile-empty"></div>`;
                }

                const count = day.contributionCount;
                const label = `${count} commit${count === 1 ? '' : 's'} on ${formatGitHubDate(day.date)}`;

                return `
          <a
            class="github-tile ${getGitHubTileClass(count)}"
            href="https://github.com/${username}"
            target="_blank"
            rel="noreferrer"
            aria-label="${label}"
            title="${label}"
          ></a>
        `;
            }).join('');

            return `<div class="github-graph-week" data-week="${weekIndex}">${daysHtml}</div>`;
        }).join('');

        container.innerHTML = `
      <div class="github-graph-wrap">
        ${firstDay ? `<div class="github-graph-label">${formatGitHubLabel(firstDay.date)}</div>` : ''}
        <div class="github-graph-grid">${weeksHtml}</div>
        ${lastDay ? `<div class="github-graph-label" style="transform:none; writing-mode:vertical-rl;">${formatGitHubLabel(lastDay.date)}</div>` : ''}
      </div>
    `;
        pinGitHubGraphRight();
    } catch (error) {
        container.innerHTML = `<div class="github-graph-status">Failed to load GitHub contributions.</div>`;
    }
}

window.addEventListener('resize', pinGitHubGraphRight);
document.addEventListener('DOMContentLoaded', initGitHubGraph);

// ─── Film Grain ───────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
    const overlay = document.getElementById('grain-overlay');
    if (!overlay) return;

    const SIZE = 200;
    const FRAME_COUNT = 6;
    const FRAME_INTERVAL = 120; // ms between frame swaps (~12fps grain)

    // Pre-generate FRAME_COUNT unique noise textures
    const frames = Array.from({ length: FRAME_COUNT }, () => {
        const c = document.createElement('canvas');
        c.width = SIZE;
        c.height = SIZE;
        const ctx = c.getContext('2d');
        const img = ctx.createImageData(SIZE, SIZE);
        for (let i = 0; i < img.data.length; i += 4) {
            const v = Math.random() * 255 | 0;
            img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
            img.data[i + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
        return c.toDataURL();
    });

    overlay.style.backgroundSize = `${SIZE}px ${SIZE}px`;

    let frameIdx = 0;
    let lastSwap = 0;

    function tickGrain(t) {
        if (t - lastSwap >= FRAME_INTERVAL) {
            overlay.style.backgroundImage = `url(${frames[frameIdx]})`;
            frameIdx = (frameIdx + 1) % FRAME_COUNT;
            lastSwap = t;
        }
        requestAnimationFrame(tickGrain);
    }

    requestAnimationFrame(tickGrain);
});

// ─────────────────────────────────────────────────────────────────────────────

// ─── Visitor Counter ──────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {
    const counter = document.getElementById('visitor-counter');
    const countEl = document.getElementById('visitor-count');
    if (!counter || !countEl) return;

    try {
        const res = await fetch('https://api.countapi.xyz/hit/khoimai05.github.io/visits');
        if (!res.ok) throw new Error();
        const { value } = await res.json();
        countEl.textContent = value.toLocaleString();
        counter.style.display = 'block';
    } catch {
        // API unavailable — keep counter hidden, no broken UI
    }
});

// ─────────────────────────────────────────────────────────────────────────────

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ─── Career timeline rail ────────────────────────────────────────────────────
// A line that draws itself down the experience section as you scroll.
// The first (upcoming) role is drawn as a dashed "forecast" segment.
(function careerTimeline() {
    const container = document.querySelector('#work-experience-section .projects-container');
    if (!container) return;
    const cells = Array.from(container.querySelectorAll(':scope > .nb-cell-wrapper'));
    if (cells.length < 2) return;

    container.classList.add('has-timeline');
    const rail = document.createElement('div');
    rail.className = 'tl-rail';
    const fill = document.createElement('div');
    fill.className = 'tl-fill';
    const forecast = document.createElement('div');
    forecast.className = 'tl-forecast';
    container.append(rail, fill, forecast);

    // Upcoming = a role whose start date is still in the future
    const isUpcoming = (cell) => {
        const d = cell.querySelector('.experience-dates');
        if (!d) return false;
        const m = d.textContent.trim().match(/^([A-Za-z]{3})[a-z]*\s+(\d{4})/);
        if (!m) return false;
        const month = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[1].toLowerCase()) / 3;
        return month >= 0 && new Date(+m[2], month, 1) > new Date();
    };
    const upcoming = isUpcoming(cells[0]);

    const nodes = cells.map((cell, i) => {
        const node = document.createElement('span');
        node.className = 'tl-node';
        node.setAttribute('aria-hidden', 'true');
        if (i === 0 && upcoming) {
            node.classList.add('forecast');
            const label = document.createElement('span');
            label.className = 'tl-node-label';
            label.textContent = 'next';
            node.appendChild(label);
        }
        cell.appendChild(node);
        return node;
    });

    // Node y-positions relative to the container (recomputed on resize)
    let nodeY = [];
    let height = 0;
    function measure() {
        const top = container.getBoundingClientRect().top + window.scrollY;
        height = container.offsetHeight;
        nodeY = nodes.map((n) => {
            const r = n.getBoundingClientRect();
            return r.top + window.scrollY + r.height / 2 - top;
        });
        // Rail and dashes span only from the first to the last node
        rail.style.top = nodeY[0] + 'px';
        rail.style.bottom = (height - nodeY[nodeY.length - 1]) + 'px';
    }

    let ticking = false;
    function update() {
        ticking = false;
        const rect = container.getBoundingClientRect();
        const anchor = window.innerHeight * 0.55;   // "read head" just below middle
        const progress = REDUCED_MOTION ? Infinity : anchor - rect.top;
        const first = nodeY[0];
        const last = nodeY[nodeY.length - 1];
        const reach = Math.max(first, Math.min(progress, last));

        // Solid line starts where the forecast segment ends
        const solidStart = upcoming ? nodeY[1] : first;
        if (upcoming) {
            forecast.style.top = first + 'px';
            forecast.style.height = Math.max(0, Math.min(reach, nodeY[1]) - first) + 'px';
            forecast.classList.toggle('on', progress >= first);
        }
        fill.style.top = solidStart + 'px';
        fill.style.height = Math.max(0, reach - solidStart) + 'px';

        let current = -1;
        nodes.forEach((n, i) => {
            const on = progress >= nodeY[i] - 1;
            n.classList.toggle('active', on);
            if (on) current = i;
        });
        cells.forEach((c, i) => c.classList.toggle('tl-current', i === current && progress <= last + 200));
    }

    function onScroll() {
        if (!ticking) {
            ticking = true;
            requestAnimationFrame(update);
        }
    }

    measure();
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', () => { measure(); update(); });
    // Images/fonts can shift layout after load
    window.addEventListener('load', () => { measure(); update(); });
    if ('ResizeObserver' in window) new ResizeObserver(() => { measure(); update(); }).observe(container);
})();
// ─────────────────────────────────────────────────────────────────────────────

// ─── Count-up metrics ────────────────────────────────────────────────────────
// Bold numbers in cards (120M+, 89%, 35K+ …) count up from 0 when scrolled in.
(function countUps() {
    const targets = [];
    document.querySelectorAll('.project-card-text strong').forEach((el) => {
        const m = el.textContent.trim().match(/^(\d+(?:\.\d+)?)(.*)$/);
        if (!m) return;
        const final = el.textContent;
        el.classList.add('count-up');
        el.style.minWidth = final.length + 'ch';
        targets.push({ el, value: parseFloat(m[1]), decimals: (m[1].split('.')[1] || '').length, suffix: m[2], final });
    });
    if (!targets.length || REDUCED_MOTION || !('IntersectionObserver' in window)) return;

    targets.forEach((t) => { t.el.textContent = '0' + t.suffix; });

    const DURATION = 1400;
    const ease = (x) => 1 - Math.pow(1 - x, 3);

    function run(t) {
        const start = performance.now();
        function frame(now) {
            const p = Math.min(1, (now - start) / DURATION);
            t.el.textContent = (t.value * ease(p)).toFixed(t.decimals) + t.suffix;
            if (p < 1) requestAnimationFrame(frame);
            else t.el.textContent = t.final;
        }
        requestAnimationFrame(frame);
    }

    const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            io.unobserve(entry.target);
            const t = targets.find((x) => x.el === entry.target);
            // Small delay so it starts after the notebook cell "executes"
            if (t) setTimeout(() => run(t), 450);
        });
    }, { threshold: 1, rootMargin: '0px 0px -10% 0px' });

    targets.forEach((t) => io.observe(t.el));
})();
// ─────────────────────────────────────────────────────────────────────────────

// ─── The parked car after Work Experience ────────────────────────────────────
// It rolls into its spot the first time you scroll past Work Experience, and once a visit,
// if you've been around a while, it takes a lap: off to the right, back in from
// the left edge, and parks. Click it and it launches into the Journey page.
document.addEventListener('DOMContentLoaded', () => {
    const car = document.getElementById('pit-car');
    if (!car) return;
    const svg = car.querySelector('svg');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let busy = null;          // the running animation, so a click can cut it short

    car.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;   // new tab: just follow the link
        if (still) return;
        e.preventDefault();
        svg.getAnimations().forEach(a => a.cancel());
        car.classList.remove('pc-waiting');
        car.classList.add('is-leaving');
        setTimeout(() => { window.location.href = car.href; }, 650);
    });
    // coming back with the browser's back button: park it again
    window.addEventListener('pageshow', () => car.classList.remove('is-leaving'));
    if (still) return;

    // how far it has to go to be just off the left / right edge of the screen
    const offLeft = () => -(car.getBoundingClientRect().left + 90);
    const offRight = () => window.innerWidth - car.getBoundingClientRect().left + 30;
    const brake = 'cubic-bezier(0.15, 0.7, 0.25, 1)';

    function rollIn() {
        car.classList.remove('pc-waiting');
        busy = svg.animate([
            { transform: 'translateX(-90px)', opacity: 0 },
            { transform: 'translateX(3px) rotate(0.8deg)', opacity: 1, offset: 0.82 },   // nose dips as it brakes
            { transform: 'translateX(0) rotate(0)', opacity: 1 }
        ], { duration: 1300, easing: brake });
    }

    function driveBy() {
        sessionStorage.setItem('pitCarLap', '1');
        const out = svg.animate([
            { transform: 'translateX(0)' },
            { transform: 'translateX(-3px) rotate(-2deg)', offset: 0.15 },             // squats as it pulls away
            { transform: `translateX(${offRight()}px)` }
        ], { duration: 900, easing: 'cubic-bezier(0.55, 0, 0.9, 0.4)', fill: 'forwards' });
        busy = out;
        out.onfinish = () => {
            setTimeout(() => {
                const back = svg.animate([
                    { transform: `translateX(${offLeft()}px)` },
                    { transform: 'translateX(4px) rotate(1deg)', offset: 0.86 },
                    { transform: 'translateX(0) rotate(0)' }
                ], { duration: 1500, easing: brake });
                out.cancel();
                busy = back;
            }, 700);
        };
    }

    // wait off to the side until its spot comes into view
    car.classList.add('pc-waiting');
    let inView = false, arrived = false;
    const start = performance.now();
    new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        if (inView && !arrived) { arrived = true; rollIn(); }
    }, { threshold: 0.6 }).observe(car);

    const lap = setInterval(() => {
        if (sessionStorage.getItem('pitCarLap')) { clearInterval(lap); return; }
        const idle = !busy || busy.playState === 'finished' || busy.playState === 'idle';
        if (inView && arrived && idle && performance.now() - start > 25000 && !car.classList.contains('is-leaving')) {
            clearInterval(lap);
            driveBy();
        }
    }, 1000);
});
