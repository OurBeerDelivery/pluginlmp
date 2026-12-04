(function () {
    'use strict';

    /* ================================================================
     *  NTFLX Premium Style — Netflix-style theme for Lampa
     *
     *  Stable build. Install URL and notes: see README.md in the repo.
     *
     *  Compatibility rules this file follows on purpose:
     *   - Pure ES5 (no template literals, arrow functions, let/const,
     *     endsWith, Object.assign, scroll options objects, etc.)
     *     so it parses on old Tizen / webOS / Android TV WebViews.
     *   - No CSS custom properties (var(--x)): every value is resolved
     *     in JS, because Chromium < 49 drops any rule that uses var().
     *   - Every :has() rule lives inside @supports, so browsers without
     *     :has() keep the rest of the stylesheet.
     *   - Layers stay below Lampa's own: header 15, settings 20,
     *     player/modal 50, selectbox 55. The details overlay uses 45.
     *   - Lite mode (auto on weak devices) drops blur, big shadows,
     *     neighbour shifting and scroll listeners, keeps the look.
     * ================================================================ */

    var VERSION = '13.0.0';
    var STYLE_ID = 'ntflx-premium-style';
    var I = ' !important';

    // ─────────────────────────────────────────────────────────────────
    //  SECTION 0 — SMALL HELPERS
    // ─────────────────────────────────────────────────────────────────

    function store(key, def) {
        var v = Lampa.Storage.get(key, def);
        return (v === undefined || v === null || v === '') ? def : v;
    }

    function oneOf(value, allowed, def) {
        for (var i = 0; i < allowed.length; i++) if (allowed[i] === value) return value;
        return def;
    }

    function endsWith(str, suffix) {
        str = String(str || '');
        return str.indexOf(suffix, str.length - suffix.length) !== -1;
    }

    function removeNode(node) {
        if (node && node.parentNode) node.parentNode.removeChild(node);
    }

    function hexToRgb(h) {
        var r = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(h || '');
        return r ? parseInt(r[1], 16) + ',' + parseInt(r[2], 16) + ',' + parseInt(r[3], 16) : '229,9,20';
    }

    // CSS helpers with -webkit- prefixes for old WebKit TVs
    function tf(v) { return '-webkit-transform:' + v + I + ';transform:' + v + I + ';'; }
    function tr(v) { return '-webkit-transition:' + v + I + ';transition:' + v + I + ';'; }
    function bf(v) { return '-webkit-backdrop-filter:' + v + I + ';backdrop-filter:' + v + I + ';'; }
    function flex() { return 'display:-webkit-box' + I + ';display:-webkit-flex' + I + ';display:flex' + I + ';'; }
    function inlineFlex() { return 'display:-webkit-inline-box' + I + ';display:-webkit-inline-flex' + I + ';display:inline-flex' + I + ';'; }
    function center() { return '-webkit-box-align:center' + I + ';-webkit-align-items:center' + I + ';align-items:center' + I + ';'; }
    function rule(sel, body) { return sel + '{' + body + '}\n'; }

    // ─────────────────────────────────────────────────────────────────
    //  SECTION 1 — DEVICE & PERFORMANCE DETECTION
    // ─────────────────────────────────────────────────────────────────

    var UA = navigator.userAgent || '';
    var probeResult = null; // 'lite' | 'ok' | null (not measured yet)

    function chromeMajor() {
        var m = /Chrom(e|ium)\/(\d+)/.exec(UA);
        return m ? parseInt(m[2], 10) : 0;
    }

    function androidMajor() {
        var m = /Android (\d+)/.exec(UA);
        return m ? parseInt(m[1], 10) : 0;
    }

    function isTouchScreen() {
        if (document.body && document.body.className.indexOf('true--mobile') !== -1) return true;
        try { if (Lampa.Platform && Lampa.Platform.screen && Lampa.Platform.screen('mobile')) return true; } catch (e) { /* ignore */ }
        return false;
    }

    function supportsCss(prop, val) {
        try { return !!(window.CSS && CSS.supports && CSS.supports(prop, val)); } catch (e) { return false; }
    }

    /** Signals that the device is weak or old. Cheap, runs synchronously. */
    function looksWeak() {
        try { if (Lampa.Storage.field && Lampa.Storage.field('light_version')) return true; } catch (e) { /* ignore */ }
        if (/NetCast|Orsay|Maple|SmartTV|SMART-TV|Opera TV|NETTV|Metrological|Vidaa|VIDAA|Hisense|HbbTV/i.test(UA)) return true;
        if (/Web0S|webOS/i.test(UA) && chromeMajor() && chromeMajor() < 79) return true;
        if (/Tizen/i.test(UA) && chromeMajor() && chromeMajor() < 76) return true;
        if (/Tizen [2-4]\./i.test(UA)) return true;
        var cm = chromeMajor();
        if (cm && cm < 70) return true;
        var am = androidMajor();
        if (am && am < 7) return true;
        if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) return true;
        if (navigator.deviceMemory && navigator.deviceMemory <= 2) return true;
        if (!window.CSS || !CSS.supports) return true;
        return false;
    }

    function isLite() {
        var mode = store('ntflx_perf_mode', 'auto');
        if (mode === 'lite') return true;
        if (mode === 'quality') return false;
        return looksWeak() || probeResult === 'lite';
    }

    /**
     * Measures real frame time for ~1.5 s after start. If the device
     * cannot hold ~30 fps while idle, auto mode switches to lite.
     */
    function runFpsProbe() {
        if (store('ntflx_perf_mode', 'auto') !== 'auto' || looksWeak()) return;
        var raf = window.requestAnimationFrame || window.webkitRequestAnimationFrame;
        if (!raf) { probeResult = 'lite'; injectCSS(); return; }
        var frames = 0, start = 0, last = 0, slow = 0;
        function step(ts) {
            if (!start) { start = ts; last = ts; }
            if (ts - last > 50) slow++;
            last = ts;
            frames++;
            if (ts - start < 1500) { raf(step); return; }
            var avg = (ts - start) / Math.max(frames, 1);
            probeResult = (avg > 34 || slow > 6) ? 'lite' : 'ok';
            if (probeResult === 'lite') injectCSS();
        }
        setTimeout(function () { raf(step); }, 2500);
    }

    // ─────────────────────────────────────────────────────────────────
    //  SECTION 2 — I18N
    // ─────────────────────────────────────────────────────────────────

    // key: [en, uk, ru]
    var STR = {
        ps_title: ['Netflix Premium', 'Netflix Premium', 'Netflix Premium'],
        sec_general: ['General', 'Загальне', 'Общее'],
        sec_hero: ['Movie page', 'Сторінка фільму', 'Страница фильма'],
        sec_buttons: ['Buttons', 'Кнопки', 'Кнопки'],
        sec_cards: ['Cards', 'Картки', 'Карточки'],
        sec_sidebar: ['Side menu', 'Бокове меню', 'Боковое меню'],
        perf_mode: ['Performance mode', 'Режим продуктивності', 'Режим производительности'],
        perf_mode_d: ['Auto turns on Lite on old or weak TVs', 'Авто вмикає легкий режим на старих і слабких ТВ', 'Авто включает лёгкий режим на старых и слабых ТВ'],
        perf_auto: ['Auto', 'Авто', 'Авто'],
        perf_quality: ['Maximum quality', 'Максимальна якість', 'Максимальное качество'],
        perf_lite: ['Lite (smooth on old TVs)', 'Легкий (плавно на старих ТВ)', 'Лёгкий (плавно на старых ТВ)'],
        accent_color: ['Accent color', 'Акцентний колір', 'Акцентный цвет'],
        red: ['Netflix Red', 'Червоний Netflix', 'Красный Netflix'],
        gold: ['Cinematic Gold', 'Кінозолото', 'Кинозолото'],
        silver: ['Silver', 'Срібло', 'Серебро'],
        blue: ['Electric Blue', 'Електричний синій', 'Электрический синий'],
        purple: ['Royal Purple', 'Королівський фіолетовий', 'Королевский фиолетовый'],
        green: ['Emerald', 'Смарагд', 'Изумруд'],
        orange: ['Sunset Orange', 'Помаранчевий захід', 'Оранжевый закат'],
        pink: ['Neon Pink', 'Неоновий рожевий', 'Неоновый розовый'],
        font_family: ['Font', 'Шрифт', 'Шрифт'],
        font_system: ['System (fastest)', 'Системний (найшвидший)', 'Системный (самый быстрый)'],
        bg_tone: ['Background tone', 'Тон фону', 'Тон фона'],
        bg_black: ['Deep black', 'Глибокий чорний', 'Глубокий чёрный'],
        bg_graphite: ['Graphite', 'Графіт', 'Графит'],
        bg_midnight: ['Midnight blue', 'Нічний синій', 'Ночной синий'],
        hero_info: ['Movie page details', 'Інформація на сторінці', 'Информация на странице'],
        hero_minimal: ['Minimal (logo + buttons)', 'Мінімум (лого + кнопки)', 'Минимум (лого + кнопки)'],
        hero_full: ['Full (ratings, genres, text)', 'Повна (рейтинги, жанри, опис)', 'Полная (рейтинги, жанры, описание)'],
        logo_height: ['Logo size', 'Розмір логотипа', 'Размер логотипа'],
        logo_lang: ['Logo language', 'Мова логотипа', 'Язык логотипа'],
        fog: ['Backdrop darkening', 'Затемнення фону', 'Затемнение фона'],
        rating_set: ['Ratings', 'Рейтинги', 'Рейтинги'],
        r_all: ['All', 'Усі', 'Все'],
        r_no_kp: ['Hide Kinopoisk', 'Без Кінопошуку', 'Без Кинопоиска'],
        r_west: ['TMDB + IMDb', 'TMDB + IMDb', 'TMDB + IMDb'],
        r_tmdb: ['TMDB only', 'Тільки TMDB', 'Только TMDB'],
        r_none: ['Hide all', 'Приховати всі', 'Скрыть все'],
        btn_style: ['Button style', 'Стиль кнопок', 'Стиль кнопок'],
        btn_glass: ['Glass (semi-transparent)', 'Скло (напівпрозорі)', 'Стекло (полупрозрачные)'],
        btn_outline: ['Outline', 'Контур', 'Контур'],
        btn_solid: ['Solid dark', 'Суцільні темні', 'Сплошные тёмные'],
        btn_opacity: ['Button transparency', 'Прозорість кнопок', 'Прозрачность кнопок'],
        btn_blur: ['Blur behind buttons', 'Розмиття під кнопками', 'Размытие под кнопками'],
        btn_shape: ['Button shape', 'Форма кнопок', 'Форма кнопок'],
        shape_pill: ['Pill', 'Пігулка', 'Таблетка'],
        shape_round: ['Rounded', 'Заокруглені', 'Скруглённые'],
        shape_square: ['Square', 'Прямокутні', 'Прямоугольные'],
        btn_focus: ['Focused button', 'Кнопка у фокусі', 'Кнопка в фокусе'],
        focus_accent: ['Accent fill', 'Заливка акцентом', 'Заливка акцентом'],
        focus_white: ['White fill', 'Біла заливка', 'Белая заливка'],
        focus_ring: ['Accent outline', 'Акцентний контур', 'Акцентный контур'],
        btn_size: ['Button size', 'Розмір кнопок', 'Размер кнопок'],
        card_scale: ['Focused card zoom', 'Збільшення картки у фокусі', 'Увеличение карточки в фокусе'],
        neighbor_shift: ['Move neighbours apart', 'Розсувати сусідні картки', 'Раздвигать соседние карточки'],
        neighbor_shift_d: ['Keeps a zoomed card from covering others', 'Щоб збільшена картка не перекривала сусідні', 'Чтобы увеличенная карточка не перекрывала соседние'],
        card_radius: ['Card corners', 'Кути карток', 'Углы карточек'],
        card_border_focus: ['Focused card border', 'Рамка картки у фокусі', 'Рамка карточки в фокусе'],
        card_border_idle: ['Idle card border', 'Рамка картки у спокої', 'Рамка карточки в покое'],
        card_glow: ['Accent glow on focus', 'Світіння у фокусі', 'Свечение в фокусе'],
        badge_style: ['Rating badge', 'Значок рейтингу', 'Значок рейтинга'],
        badge_color: ['Colored by score', 'Колір за оцінкою', 'Цвет по оценке'],
        badge_accent: ['Accent color', 'Акцентний колір', 'Акцентный цвет'],
        card_titles: ['Titles under cards', 'Назви під картками', 'Названия под карточками'],
        sb_width: ['Menu width', 'Ширина меню', 'Ширина меню'],
        sb_opacity: ['Menu background', 'Фон меню', 'Фон меню'],
        sb_blur: ['Menu blur', 'Розмиття меню', 'Размытие меню'],
        sb_font: ['Menu font size', 'Розмір шрифту меню', 'Размер шрифта меню'],
        menu_focus: ['Focused menu item', 'Пункт меню у фокусі', 'Пункт меню в фокусе'],
        menu_fill: ['Accent fill', 'Заливка акцентом', 'Заливка акцентом'],
        menu_line: ['Accent line', 'Акцентна лінія', 'Акцентная линия'],
        on: ['On', 'Увімк.', 'Вкл.'],
        off: ['Off', 'Вимк.', 'Выкл.'],
        auto: ['Auto', 'Авто', 'Авто'],
        native: ['Lampa default', 'Як у Lampa', 'Как в Lampa'],
        transparent: ['None', 'Немає', 'Нет'],
        white: ['White', 'Біла', 'Белая'],
        black: ['Black', 'Чорна', 'Чёрная'],
        accent: ['Accent', 'Акцент', 'Акцент'],
        hidden: ['Hidden', 'Приховати', 'Скрыть'],
        xs: ['Extra small', 'Дуже малий', 'Очень маленький'],
        s: ['Small', 'Малий', 'Маленький'],
        m: ['Medium', 'Середній', 'Средний'],
        l: ['Large', 'Великий', 'Большой'],
        xl: ['Extra large', 'Дуже великий', 'Очень большой'],
        light: ['Light', 'Легке', 'Лёгкое'],
        medium: ['Medium', 'Середнє', 'Среднее'],
        strong: ['Strong', 'Сильне', 'Сильное'],
        compact: ['Compact', 'Компактне', 'Компактное'],
        wide: ['Wide', 'Широке', 'Широкое'],
        clear: ['Almost clear', 'Майже прозоре', 'Почти прозрачное'],
        glassy: ['Glass', 'Скло', 'Стекло'],
        dark_glass: ['Dark glass', 'Темне скло', 'Тёмное стекло'],
        solid: ['Solid', 'Суцільне', 'Сплошное'],
        square: ['Square', 'Прямі', 'Прямые'],
        // movie page
        about_movie: ['About', 'Про фільм', 'О фильме'],
        about_tv: ['About', 'Про серіал', 'О сериале'],
        details: ['Details', 'Детальна інформація', 'Подробная информация'],
        release: ['Release date', 'Дата релізу', 'Дата релиза'],
        rating: ['Rating', 'Рейтинг', 'Рейтинг'],
        genres: ['Genres', 'Жанри', 'Жанры'],
        cast: ['Top cast', 'У ролях', 'В ролях'],
        duration: ['Duration', 'Тривалість', 'Продолжительность'],
        min: ['min', 'хв', 'мин'],
        close: ['Close', 'Закрити', 'Закрыть']
    };

    function langIndex() {
        var l = 'uk';
        try { l = Lampa.Storage.get('language', 'uk') || 'uk'; } catch (e) { /* ignore */ }
        if (l === 'uk' || l === 'ua') return 1;
        if (l === 'ru' || l === 'be') return 2;
        return 0;
    }

    function t(key) {
        var row = STR[key];
        if (!row) return key;
        return row[langIndex()] || row[0];
    }

    function langCode() {
        var i = langIndex();
        return i === 1 ? 'uk' : (i === 2 ? 'ru' : 'en');
    }

    // ─────────────────────────────────────────────────────────────────
    //  SECTION 3 — LOGO ENGINE  (Lampa.TMDB.api + key, no hardcoded keys)
    // ─────────────────────────────────────────────────────────────────

    var LogoEngine = {
        _cachePrefix: 'ntflx_logo_v7_',

        _key: function (type, id, lang) {
            return this._cachePrefix + type + '_' + id + '_' + lang;
        },

        _getCached: function (key) {
            try {
                var s = sessionStorage.getItem(key);
                if (s) return s;
            } catch (e) { /* ignore */ }
            return Lampa.Storage.get(key, null);
        },

        _setCached: function (key, value) {
            var v = value || 'none';
            try { sessionStorage.setItem(key, v); } catch (e) { /* ignore */ }
            Lampa.Storage.set(key, v);
        },

        /** Best logo: target language PNG → (uk → ru) → en → any. */
        _pickBest: function (logos, targetLang) {
            if (!logos || !logos.length) return null;
            var sorted = logos.slice().sort(function (a, b) {
                var aS = endsWith((a.file_path || '').toLowerCase(), '.svg');
                var bS = endsWith((b.file_path || '').toLowerCase(), '.svg');
                return aS === bS ? 0 : (aS ? 1 : -1);
            });
            var i;
            for (i = 0; i < sorted.length; i++) if (sorted[i].iso_639_1 === targetLang && sorted[i].file_path) return sorted[i].file_path;
            if (targetLang === 'uk' || targetLang === 'ua') {
                for (i = 0; i < sorted.length; i++) if (sorted[i].iso_639_1 === 'ru' && sorted[i].file_path) return sorted[i].file_path;
            }
            for (i = 0; i < sorted.length; i++) if (sorted[i].iso_639_1 === 'en' && sorted[i].file_path) return sorted[i].file_path;
            return sorted[0] && sorted[0].file_path ? sorted[0].file_path : null;
        },

        _getLang: function () {
            var manual = store('ntflx_logo_lang', 'auto');
            if (manual && manual !== 'auto') return manual;
            var u = Lampa.Storage.get('logo_lang', '');
            return u || Lampa.Storage.get('language', 'uk') || 'uk';
        },

        resolve: function (movie, done) {
            if (!movie || !movie.id) { done(null); return; }
            var type = movie.name ? 'tv' : 'movie';
            var lang = this._getLang();
            var cacheKey = this._key(type, movie.id, lang);
            var cached = this._getCached(cacheKey);
            if (cached === 'none') { done(null); return; }
            if (cached) { done(cached); return; }

            var url = Lampa.TMDB.api(type + '/' + movie.id + '/images?api_key=' + Lampa.TMDB.key() +
                '&include_image_language=' + lang + ',ru,en,null');
            var self = this;
            // Lite devices get a smaller logo file
            var size = isLite() ? 'w500' : (Lampa.Storage.get('logo_size', 'original') || 'original');

            $.get(url, function (data) {
                var path = self._pickBest(data && data.logos, lang);
                if (path) {
                    var imgUrl = Lampa.TMDB.image('/t/p/' + size + path.replace('.svg', '.png'));
                    self._setCached(cacheKey, imgUrl);
                    done(imgUrl);
                } else {
                    self._setCached(cacheKey, 'none');
                    done(null);
                }
            }).fail(function () { done(null); });
        }
    };

    // ─────────────────────────────────────────────────────────────────
    //  SECTION 4 — MOVIE PAGE (hero logo, fog, "About" overlay)
    // ─────────────────────────────────────────────────────────────────

    function logoMaxHeight() {
        var h = store('ntflx_logo_height', '200px');
        var mobile = isTouchScreen() || window.innerWidth <= 576;
        if (mobile) return Math.min(parseInt(h, 10) || 200, 130) + 'px';
        return h;
    }

    function applyLogoStyles(img) {
        img.style.display = 'block';
        img.style.maxWidth = '100%';
        img.style.maxHeight = logoMaxHeight();
        img.style.width = 'auto';
        img.style.height = 'auto';
        img.style.objectFit = 'contain';
        img.style.objectPosition = 'left bottom';
        img.style.boxSizing = 'border-box';
        img.style.paddingBottom = '0.2em';
        if (!isLite()) img.style.filter = 'drop-shadow(0 4px 20px rgba(0,0,0,0.85))';
    }

    /** Swap title text for the logo. Lite: instant swap; full: fade + height morph. */
    function showLogo(imgUrl, titleElem) {
        var domTitle = titleElem[0];
        var img = new Image();
        applyLogoStyles(img);

        if (isLite()) {
            img.onload = function () { titleElem.empty().append(img); };
            img.src = imgUrl;
            return;
        }

        img.style.opacity = '0';
        img.onload = function () {
            var startH = domTitle.getBoundingClientRect().height;
            titleElem.css({ transition: 'opacity 0.3s ease', opacity: '0' });
            setTimeout(function () {
                titleElem.empty().append(img);
                titleElem.css({ opacity: '1', transition: 'none' });
                var endH = domTitle.getBoundingClientRect().height;
                domTitle.style.height = startH + 'px';
                domTitle.style.overflow = 'hidden';
                void domTitle.offsetHeight;
                domTitle.style.transition = 'height 0.4s cubic-bezier(0.4, 0, 0.2, 1)';
                domTitle.style.height = endH + 'px';
                setTimeout(function () {
                    img.style.transition = 'opacity 0.4s ease';
                    img.style.opacity = '1';
                }, 300);
                setTimeout(function () {
                    domTitle.style.height = '';
                    domTitle.style.overflow = '';
                    domTitle.style.transition = '';
                }, 900);
            }, 300);
        };
        img.onerror = function () { titleElem.css({ opacity: '1', transition: 'none' }); };
        img.src = imgUrl;
    }

    function scrollBox(el, delta) {
        var target = Math.max(0, el.scrollTop + delta);
        if (isLite()) el.scrollTop = target;
        else $(el).stop(true).animate({ scrollTop: target }, 220);
    }

    function openDetails(movie, type, render, returnFocusTo) {
        var accent = store('ntflx_accent_color', '#e50914');
        var overlay = $('<div class="ntflx-overlay"></div>');
        var closeBtn = $('<div class="ntflx-overlay__close selector" role="button"></div>')
            .attr('aria-label', t('close'))
            .html('<svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>');
        var closed = false;
        var prev = Lampa.Controller.enabled ? Lampa.Controller.enabled() : null;
        var prevName = prev && prev.name && prev.name !== 'ntflx_details' ? prev.name : 'content';

        function close(e) {
            if (closed) return;
            closed = true;
            if (e && e.stopPropagation) e.stopPropagation();
            overlay.remove();
            $('body').removeClass('ntflx-overlay-open');
            setTimeout(function () {
                Lampa.Controller.toggle(prevName);
                var target = returnFocusTo && $(returnFocusTo).closest('body').length ? returnFocusTo : render.find('.full-start__button.selector, .selector').first()[0];
                if (target) Lampa.Controller.collectionFocus(target, render[0]);
            }, 30);
        }

        closeBtn.on('hover:enter click', close);

        var wrap = $('<div class="ntflx-overlay__wrap"></div>');
        var head = $('<div class="ntflx-overlay__head"></div>');
        var logoWrap = $('<div class="ntflx-overlay__logo"></div>');
        var titleEl = $('<h2 class="ntflx-overlay__title"></h2>').text(movie.title || movie.name || '');
        logoWrap.append(titleEl);
        head.append(logoWrap).append($('<div class="ntflx-overlay__label"></div>').css('color', accent).text(t('details')));
        wrap.append(head);

        LogoEngine.resolve(movie, function (url) {
            if (!url || closed) return;
            var img = $('<img>').addClass('ntflx-overlay__logo-img').attr('alt', movie.title || movie.name || '');
            img.on('load', function () { logoWrap.empty().append(img); });
            img.attr('src', url);
        });

        var grid = $('<div class="ntflx-overlay__grid"></div>');
        var left = $('<div class="ntflx-overlay__main"></div>');
        if (movie.overview) left.append($('<div class="ntflx-overlay__text"></div>').text(movie.overview));

        var meta = $('<div class="ntflx-overlay__meta"></div>');
        function addMeta(label, valueNode) {
            if (!valueNode) return;
            var cell = $('<div class="ntflx-overlay__cell"></div>');
            cell.append($('<div class="ntflx-overlay__cell-label"></div>').text(label));
            cell.append($('<div class="ntflx-overlay__cell-value"></div>').append(valueNode));
            meta.append(cell);
        }
        var date = movie.release_date || movie.first_air_date;
        if (date) addMeta(t('release'), document.createTextNode(date));
        if (movie.vote_average) {
            var v = $('<span></span>');
            v.append($('<b></b>').css('color', accent).text(Number(movie.vote_average).toFixed(1)));
            var stars = '', filled = Math.round(movie.vote_average / 2);
            for (var s = 0; s < 5; s++) stars += s < filled ? '★' : '☆';
            v.append($('<span class="ntflx-overlay__stars"></span>').text(' ' + stars));
            addMeta(t('rating'), v);
        }
        if (movie.runtime) addMeta(t('duration'), document.createTextNode(movie.runtime + ' ' + t('min')));
        if (movie.genres && movie.genres.length) {
            var g = [];
            for (var gi = 0; gi < movie.genres.length; gi++) if (movie.genres[gi].name) g.push(movie.genres[gi].name);
            if (g.length) addMeta(t('genres'), document.createTextNode(g.join(', ')));
        }
        left.append(meta);

        var right = $('<div class="ntflx-overlay__side"></div>');
        right.append($('<div class="ntflx-overlay__cell-label"></div>').text(t('cast')));
        var castWrap = $('<div class="ntflx-overlay__cast"></div>');
        right.append(castWrap);
        $.get(Lampa.TMDB.api(type + '/' + movie.id + '/credits?api_key=' + Lampa.TMDB.key() + '&language=' + langCode()), function (data) {
            if (closed || !data || !data.cast) return;
            var list = data.cast.slice(0, 6);
            for (var i = 0; i < list.length; i++) {
                var actor = list[i];
                var row = $('<div class="ntflx-overlay__actor"></div>');
                var ph = $('<div class="ntflx-overlay__actor-img"></div>');
                if (actor.profile_path) ph.append($('<img>').attr('src', Lampa.TMDB.image('t/p/w185' + actor.profile_path)));
                var txt = $('<div></div>');
                txt.append($('<div class="ntflx-overlay__actor-name"></div>').text(actor.name || ''));
                txt.append($('<div class="ntflx-overlay__actor-role"></div>').text(actor.character || ''));
                castWrap.append(row.append(ph).append(txt));
            }
        });

        grid.append(left).append(right);
        wrap.append(grid);
        overlay.append(closeBtn).append(wrap);
        $('body').append(overlay).addClass('ntflx-overlay-open');

        // Touch: swipe right or pull down at the top closes, like Lampa's own panels
        var sx = 0, sy = 0, st = 0;
        overlay.on('touchstart', function (e) {
            var p = e.originalEvent.touches ? e.originalEvent.touches[0] : e.originalEvent;
            sx = p.clientX; sy = p.clientY; st = overlay[0].scrollTop;
        });
        overlay.on('touchend', function (e) {
            var p = e.originalEvent.changedTouches ? e.originalEvent.changedTouches[0] : e.originalEvent;
            var dx = p.clientX - sx, dy = p.clientY - sy;
            if (dx > 90 && Math.abs(dy) < 60) close();
            else if (st <= 0 && dy > 120 && Math.abs(dx) < 60) close();
        });

        // Remote / keyboard: up/down scroll, back closes, focus never leaves the overlay
        Lampa.Controller.add('ntflx_details', {
            toggle: function () {
                Lampa.Controller.collectionSet(overlay);
                Lampa.Controller.collectionFocus(closeBtn[0], overlay);
            },
            up: function () {
                if (overlay[0].scrollTop > 10) scrollBox(overlay[0], -Math.round(window.innerHeight * 0.4));
                else Lampa.Controller.collectionFocus(closeBtn[0], overlay);
            },
            down: function () { scrollBox(overlay[0], Math.round(window.innerHeight * 0.4)); },
            left: function () { },
            right: function () { },
            enter: function () { close(); },
            back: close
        });
        Lampa.Controller.toggle('ntflx_details');
    }

    function addAboutButton(render, movie, type) {
        var buttons = render.find('.full-start-new__buttons, .full-start__buttons').first();
        if (!buttons.length || render.find('.ntflx-desc-btn').length) return;
        var svg = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>';
        var btn = $('<div class="full-start__button selector ntflx-desc-btn">' + svg + '<span></span></div>');
        btn.find('span').text(type === 'tv' ? t('about_tv') : t('about_movie'));
        btn.on('hover:enter click', function (e) {
            if ($('body').hasClass('ntflx-overlay-open')) return;
            if (e && e.stopPropagation) e.stopPropagation();
            openDetails(movie, type, render, btn[0]);
        });
        buttons.append(btn);
    }

    function initHeroProcessor() {
        if (window.__ntflx_hero_bound) return;
        window.__ntflx_hero_bound = true;

        Lampa.Listener.follow('full', function (e) {
            if (e.type !== 'complite' || !e.data || !e.data.movie) return;

            var movie = e.data.movie;
            var type = movie.name ? 'tv' : 'movie';
            var render = e.object.activity.render();
            var hero = render.find('.full-start-new, .full-start').first();
            var titleElem = render.find('.full-start-new__title, .full-start__title').first();

            // Fog layer (a real element so we can change it without CSS variables)
            if (hero.length && !hero.find('.ntflx-fog').length) hero.prepend('<div class="ntflx-fog"></div>');

            // Phones: one background on the hero itself (lighter than the desktop layer)
            if (hero.length && (isTouchScreen() || window.innerWidth <= 768)) {
                var bg = '';
                if (movie.backdrop_path) bg = Lampa.TMDB.image('t/p/w1280' + movie.backdrop_path);
                else if (movie.poster_path) bg = Lampa.TMDB.image('t/p/w780' + movie.poster_path);
                if (bg) hero[0].style.backgroundImage = 'url("' + bg + '")';
            }

            addAboutButton(render, movie, type);

            if (!titleElem.length) return;
            var lang = LogoEngine._getLang();
            var cached = LogoEngine._getCached(LogoEngine._key(type, movie.id, lang));
            if (cached === 'none') return;
            if (cached) {
                var img = new Image();
                img.src = cached;
                if (img.complete) {
                    applyLogoStyles(img);
                    titleElem.empty().append(img);
                    return;
                }
                showLogo(cached, titleElem);
                return;
            }
            LogoEngine.resolve(movie, function (url) { if (url) showLogo(url, titleElem); });
        });
    }

    /** Darkens the backdrop as the movie page scrolls (full mode only). */
    function initScrollFog() {
        if (window.__ntflx_fog_bound) return;
        window.__ntflx_fog_bound = true;
        var raf = window.requestAnimationFrame || function (f) { return setTimeout(f, 16); };
        var pending = false;
        document.addEventListener('scroll', function (e) {
            if (pending || isLite()) return;
            var el = e.target;
            if (!el || !el.className || typeof el.className !== 'string' || el.className.indexOf('scroll__body') === -1) return;
            pending = true;
            raf(function () {
                pending = false;
                var fog = el.querySelector('.ntflx-fog');
                if (fog) fog.style.opacity = String(Math.min(1, 0.55 + el.scrollTop / 500));
            });
        }, true);
    }

    // ─────────────────────────────────────────────────────────────────
    //  SECTION 5 — CARDS (rating colors, first-interaction guard)
    // ─────────────────────────────────────────────────────────────────

    function initCardProcessor() {
        if (window.__ntflx_cards_bound) return;
        window.__ntflx_cards_bound = true;

        // Do not zoom the auto-focused card on startup until the user
        // actually uses a remote, keyboard, mouse or touch screen.
        var evs = ['keydown', 'mousedown', 'mousemove', 'wheel', 'touchstart', 'pointerdown'];
        function enable() {
            if (document.body) document.body.className += ' ntflx-user-interacted';
            for (var i = 0; i < evs.length; i++) document.removeEventListener(evs[i], enable, true);
        }
        for (var i = 0; i < evs.length; i++) document.addEventListener(evs[i], enable, true);

        function colorizeRatings() {
            if (store('ntflx_badge_style', 'color') !== 'color') return;
            var badges = document.querySelectorAll('.card__vote:not([data-ntflx-colored])');
            for (var b = 0; b < badges.length; b++) {
                var el = badges[b];
                el.setAttribute('data-ntflx-colored', '1');
                var val = parseFloat((el.textContent || '').replace(',', '.'));
                if (isNaN(val)) continue;
                var color = val >= 7.5 ? '#2ecc71' : (val >= 6.5 ? '#f1c40f' : (val >= 5 ? '#e67e22' : '#e74c3c'));
                el.style.setProperty('background', color, 'important');
                el.style.setProperty('color', val >= 6.5 ? '#000' : '#fff', 'important');
            }
        }

        var timer = null;
        if (window.MutationObserver) {
            new MutationObserver(function () {
                if (timer) return;
                timer = setTimeout(function () { timer = null; colorizeRatings(); }, 250);
            }).observe(document.body, { childList: true, subtree: true });
        } else {
            setInterval(colorizeRatings, 1500);
        }
        colorizeRatings();
    }

    // ─────────────────────────────────────────────────────────────────
    //  SECTION 6 — CSS BUILDER  (no CSS variables, no template literals)
    // ─────────────────────────────────────────────────────────────────

    function readConfig() {
        var lite = isLite();
        var c = {
            lite: lite,
            touch: isTouchScreen(),
            accent: store('ntflx_accent_color', '#e50914'),
            font: store('ntflx_font_family', 'Montserrat'),
            bg: oneOf(store('ntflx_bg_tone', 'black'), ['black', 'graphite', 'midnight'], 'black'),
            heroInfo: oneOf(store('ntflx_hero_info', 'minimal'), ['minimal', 'full'], 'minimal'),
            fog: oneOf(store('ntflx_fog', 'medium'), ['light', 'medium', 'strong'], 'medium'),
            ratings: store('ntflx_rating_set', 'no_kp'),
            btnStyle: oneOf(store('ntflx_btn_style', 'glass'), ['glass', 'outline', 'solid'], 'glass'),
            btnOpacity: parseFloat(store('ntflx_btn_opacity', '0.18')) || 0.18,
            btnBlur: store('ntflx_btn_blur', 'on') === 'on' && !lite,
            btnShape: oneOf(store('ntflx_btn_shape', 'pill'), ['pill', 'round', 'square'], 'pill'),
            btnFocus: oneOf(store('ntflx_btn_focus', 'accent'), ['accent', 'white', 'ring'], 'accent'),
            btnSize: oneOf(store('ntflx_btn_size', 'm'), ['s', 'm', 'l'], 'm'),
            scale: parseFloat(store('ntflx_card_scale', '1.08')) || 1.08,
            shift: store('ntflx_neighbor_shift', 'on') === 'on' && !lite,
            radius: store('ntflx_card_radius', '8px'),
            borderFocus: store('ntflx_card_border_focus', 'accent'),
            borderIdle: store('ntflx_card_border_idle', 'transparent'),
            glow: store('ntflx_card_glow', 'on') === 'on' && !lite,
            badge: oneOf(store('ntflx_badge_style', 'color'), ['color', 'accent', 'hidden'], 'color'),
            titles: store('ntflx_card_titles', 'on') === 'on',
            sbWidth: oneOf(store('ntflx_sidebar_width', 'native'), ['native', '13em', '17em', '19em'], 'native'),
            sbOpacity: store('ntflx_sidebar_opacity', '0.45'),
            sbBlur: oneOf(store('ntflx_backdrop_blur', '30px'), ['0px', '10px', '30px', '50px'], '30px'),
            sbFont: store('ntflx_font_size_sidebar', 'native'),
            menuFocus: oneOf(store('ntflx_menu_focus', 'fill'), ['fill', 'line'], 'fill')
        };
        c.rgb = hexToRgb(c.accent);
        c.bgColor = c.bg === 'graphite' ? '#141518' : (c.bg === 'midnight' ? '#0b1020' : '#0a0a0a');
        c.bgRgb = hexToRgb(c.bgColor);
        if (c.scale < 1) c.scale = 1;
        if (c.touch) c.scale = 1; // no zoom on phones: taps, not focus
        if (c.lite && c.scale > 1.1) c.scale = 1.1;
        return c;
    }

    function borderColor(val, c) {
        if (val === 'accent') return c.accent;
        if (val === 'white') return '#ffffff';
        if (val === 'black') return '#000000';
        return 'transparent';
    }

    function fontStack(c) {
        var base = "'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
        if (c.font === 'system') return base;
        return "'" + c.font + "', " + base;
    }

    function buildCSS(c) {
        var css = '';
        var font = fontStack(c);
        var ease = 'cubic-bezier(0.25, 1, 0.5, 1)';
        var dur = c.lite ? '160ms' : '280ms';
        var radius = c.radius;
        var bIdle = borderColor(c.borderIdle, c);
        var bFocus = borderColor(c.borderFocus, c);
        var glowRgba = 'rgba(' + c.rgb + ',0.5)';

        if (c.font !== 'system' && !c.lite) {
            css += '@import url("https://fonts.googleapis.com/css2?family=' + c.font.replace(/ /g, '+') + ':wght@400;500;600;700;800;900&display=swap");\n';
        }

        css += '/* NTFLX Premium Style v' + VERSION + (c.lite ? ' (lite)' : '') + ' */\n';

        // ── Base ──
        css += rule('body', 'background-color:' + c.bgColor + I + ';font-family:' + font + I + ';color:#fff' + I + ';');
        css += rule('.items-line__title', 'font-family:' + font + I + ';font-weight:700' + I + ';text-shadow:0 2px 6px rgba(0,0,0,0.6)' + I + ';');

        // ── Header: keep Lampa's fixed header (no layout change), add a soft top shade ──
        css += rule('.head', 'background:transparent' + I + ';background-image:-webkit-linear-gradient(top, rgba(' + c.bgRgb + ',0.85) 0%, rgba(' + c.bgRgb + ',0) 100%)' + I + ';background-image:linear-gradient(to bottom, rgba(' + c.bgRgb + ',0.85) 0%, rgba(' + c.bgRgb + ',0) 100%)' + I + ';' + bf('none') + 'box-shadow:none' + I + ';');
        css += rule('.head__actions, .head__button, .head .button', 'text-shadow:0 2px 4px rgba(0,0,0,0.5)' + I + ';');

        // ── Rows: vertical room so a zoomed card never covers the row above/below ──
        var extra = Math.max(0, (c.scale - 1) * 10); // em
        css += rule('.items-line__body, .items-cards, .scroll--horizontal, .scroll--horizontal .scroll__content, .scroll--horizontal .scroll__body', 'overflow:visible' + I + ';');
        if (extra > 0) css += rule('.items-line .scroll--horizontal .scroll__body', 'padding-top:' + extra.toFixed(2) + 'em' + I + ';padding-bottom:' + extra.toFixed(2) + 'em' + I + ';');

        // ── Cards ──
        css += rule('.card', tf('translate3d(0,0,0)') + tr('-webkit-transform ' + dur + ' ' + ease + ', transform ' + dur + ' ' + ease) + '-webkit-transform-origin:center center' + I + ';transform-origin:center center' + I + ';');
        css += rule('.card__view', '-webkit-border-radius:' + radius + I + ';border-radius:' + radius + I + ';border:3px solid ' + bIdle + I + ';-webkit-box-sizing:border-box' + I + ';box-sizing:border-box' + I + ';' + tr('border-color ' + dur + ' ease'));
        css += rule('.card__img', '-webkit-border-radius:' + radius + I + ';border-radius:' + radius + I + ';object-fit:cover' + I + ';-webkit-filter:none' + I + ';filter:none' + I + ';');
        css += rule('.card__view::after, .card__view-shadow, .card .card__gradient, .card .card__mask, .card .card__blackout', 'display:none' + I + ';content:none' + I + ';');
        css += rule('.card__age', 'display:none' + I + ';');
        css += rule('.card__title', 'font-family:' + font + I + ';font-size:0.85em' + I + ';font-weight:500' + I + ';color:rgba(255,255,255,0.72)' + I + ';white-space:nowrap' + I + ';overflow:hidden' + I + ';text-overflow:ellipsis' + I + ';text-align:center' + I + ';' + (c.titles ? '' : 'display:none' + I + ';'));
        css += rule('.card.focus .card__title', 'color:#fff' + I + ';font-weight:600' + I + ';');

        // Badges
        var badgeBase = 'position:absolute' + I + ';top:0.5em' + I + ';bottom:auto' + I + ';padding:0.2em 0.45em' + I + ';font-size:0.75em' + I + ';font-weight:800' + I + ';-webkit-border-radius:0.4em' + I + ';border-radius:0.4em' + I + ';z-index:5' + I + ';' + (c.lite ? '' : 'box-shadow:0 3px 8px rgba(0,0,0,0.45)' + I + ';');
        css += rule('.card__vote', badgeBase + 'right:0.5em' + I + ';left:auto' + I + ';background:' + c.accent + I + ';color:#fff' + I + ';' + (c.badge === 'hidden' ? 'display:none' + I + ';' : ''));
        css += rule('.card__quality', badgeBase + 'left:0.5em' + I + ';right:auto' + I + ';background:rgba(255,255,255,0.92)' + I + ';color:#000' + I + ';');

        // Focus (keyboard / remote / mouse). Touch screens: no zoom, only the border.
        var zoom = 'scale(' + c.scale + ')';
        var focusSel = 'body.ntflx-user-interacted .card.focus';
        var hoverSel = 'body.ntflx-user-interacted:not(.true--mobile) .card.hover';
        css += rule(focusSel + ', ' + hoverSel, (c.scale > 1 ? tf(zoom) : '') + 'z-index:10' + I + ';');
        css += rule(focusSel + ' .card__view, ' + hoverSel + ' .card__view', 'border-color:' + bFocus + I + ';' + (c.lite ? '' : 'box-shadow:0 10px 24px rgba(0,0,0,0.7)' + (c.glow ? ', 0 0 22px ' + glowRgba : '') + I + ';'));
        css += '@media (hover: hover) and (pointer: fine) {\n' +
            rule('body:not(.true--mobile) .card:hover', (c.scale > 1 ? tf(zoom) : '') + 'z-index:10' + I + ';') +
            rule('body:not(.true--mobile) .card:hover .card__view', 'border-color:' + bFocus + I + ';') +
            '}\n';

        // Neighbour shift: only where :has() exists, so old TVs never parse it
        if (c.shift && c.scale > 1) {
            var pct = ((c.scale - 1) * 50 + 3).toFixed(1) + '%';
            css += '@supports selector(:has(a)) {\n' +
                rule('body.ntflx-user-interacted:not(.true--mobile) .items-line .card:has(~ .card.focus)', tf('translate3d(-' + pct + ',0,0)')) +
                rule('body.ntflx-user-interacted:not(.true--mobile) .items-line .card.focus ~ .card', tf('translate3d(' + pct + ',0,0)')) +
                '}\n';
        }

        // ── Movie page (hero) ──
        var fogA = c.fog === 'light' ? 0.75 : (c.fog === 'strong' ? 1 : 0.9);
        css += rule('.full-start-new, .full-start', 'position:relative' + I + ';overflow:hidden' + I + ';background-size:cover' + I + ';background-position:center top' + I + ';background-repeat:no-repeat' + I + ';');
        css += rule('.full-start-new__background, .full-start__background', '-webkit-mask-image:none' + I + ';mask-image:none' + I + ';');
        css += rule('.full-start__background', 'left:0' + I + ';width:100%' + I + ';object-fit:cover' + I + ';');
        css += rule('.full-start__background.loaded', 'opacity:0.85' + I + ';');
        css += rule('.full-start__background.dim', 'opacity:0.25' + I + ';');
        // Lampa's colour-from-poster backdrop: keep the tint but stay dark, like Netflix
        css += rule('.background', 'opacity:' + (c.bg === 'black' ? '0.16' : '0.3') + I + ';');
        css += rule('.full-start-new__gradient, .full-start__gradient, .full-start-new__mask, .full-start__mask, .full-start-new::before, .full-start-new::after, .full-start::before, .full-start::after', 'display:none' + I + ';content:none' + I + ';');
        css += rule('.ntflx-fog', 'position:absolute' + I + ';left:0' + I + ';right:0' + I + ';top:0' + I + ';bottom:0' + I + ';z-index:1' + I + ';pointer-events:none' + I + ';opacity:' + (c.lite ? 1 : 0.6) + ';' +
            'background-image:-webkit-linear-gradient(bottom, rgba(' + c.bgRgb + ',1) 0%, rgba(' + c.bgRgb + ',' + (fogA * 0.8).toFixed(2) + ') 30%, rgba(' + c.bgRgb + ',0.15) 75%, rgba(' + c.bgRgb + ',0) 100%)' + I + ';' +
            'background-image:linear-gradient(to top, rgba(' + c.bgRgb + ',1) 0%, rgba(' + c.bgRgb + ',' + (fogA * 0.8).toFixed(2) + ') 30%, rgba(' + c.bgRgb + ',0.15) 75%, rgba(' + c.bgRgb + ',0) 100%)' + I + ';' +
            (c.lite ? '' : tr('opacity 0.2s ease')));
        css += rule('.ntflx-fog-side', 'display:none' + I + ';');
        css += rule('.full-start-new__body, .full-start__body', 'position:relative' + I + ';z-index:2' + I + ';');
        css += '@media (min-width: 769px) {\n' + rule('.full-start-new__body', 'min-height:74vh' + I + ';padding-top:5em' + I + ';-webkit-box-sizing:border-box' + I + ';box-sizing:border-box' + I + ';') + '}\n';
        css += rule('.full-start-new__left, .full-start__left', 'display:none' + I + ';');
        css += rule('.full-start-new__right, .full-start__right', 'background:none' + I + ';max-width:46em' + I + ';');
        css += rule('.full-start-new__title, .full-start__title', 'font-family:' + font + I + ';font-weight:900' + I + ';letter-spacing:-0.02em' + I + ';line-height:1.05' + I + ';color:#fff' + I + ';text-shadow:0 4px 16px rgba(0,0,0,0.8)' + I + ';background:none' + I + ';max-width:100%' + I + ';');
        css += rule('.full-start-new__title img, .full-start__title img', 'max-width:100%' + I + ';background:none' + I + ';box-shadow:none' + I + ';');
        css += rule('.full-start-new__head, .full-start-new__details, .full-start-new__tagline, .full-start-new__rate-line, .full-start__details, .full-start__tagline, .full-start__rate-line, .full-start-new__text, .full-start__text', 'font-family:' + font + I + ';text-shadow:0 2px 4px rgba(0,0,0,0.6)' + I + ';');
        css += rule('.full-start-new__reactions, .full-start__reactions', 'display:none' + I + ';');
        if (c.heroInfo === 'minimal') {
            css += rule('.full-start-new__details, .full-start__details, .full-start-new__tagline, .full-start__tagline, .full-start-new__text, .full-start__text, .full-start-new__description, .full-start__description, .full-start-new__rate-line, .full-start__rate-line', 'display:none' + I + ';');
        }

        // Ratings set
        if (c.ratings === 'no_kp') css += rule('.rate--kp', 'display:none' + I + ';');
        else if (c.ratings === 'west') css += rule('.rate--kp, .rate--cub, .rate--rotten', 'display:none' + I + ';');
        else if (c.ratings === 'tmdb') css += rule('.rate--kp, .rate--imdb, .rate--cub, .rate--rotten', 'display:none' + I + ';');
        else if (c.ratings === 'none') css += rule('.full-start__rate, .full-start-new__rate-line .full-start__rate', 'display:none' + I + ';');

        // ── Buttons ──
        var bPad = c.btnSize === 's' ? '0.55em 1.2em' : (c.btnSize === 'l' ? '0.95em 2.2em' : '0.75em 1.7em');
        var bFont = c.btnSize === 's' ? '0.8em' : (c.btnSize === 'l' ? '1em' : '0.88em');
        var bRad = c.btnShape === 'pill' ? '3em' : (c.btnShape === 'round' ? '0.6em' : '0.15em');
        var op = Math.max(0.05, Math.min(0.9, c.btnOpacity));
        var bBg, bBorder;
        if (c.btnStyle === 'outline') { bBg = 'transparent'; bBorder = 'rgba(255,255,255,' + Math.min(1, op + 0.35).toFixed(2) + ')'; }
        else if (c.btnStyle === 'solid') { bBg = 'rgba(' + c.bgRgb + ',' + Math.min(0.95, op + 0.55).toFixed(2) + ')'; bBorder = 'rgba(255,255,255,0.08)'; }
        else { bBg = 'rgba(255,255,255,' + op.toFixed(2) + ')'; bBorder = 'rgba(255,255,255,' + Math.min(0.5, op + 0.1).toFixed(2) + ')'; }
        // Lite glass: a slightly darker tint stands in for the blur so text stays readable
        if (c.lite && c.btnStyle === 'glass') bBg = 'rgba(30,30,34,' + Math.min(0.85, op + 0.45).toFixed(2) + ')';

        var btnSel = '.full-start__button, .full-start-new__button';
        css += rule(btnSel, 'font-family:' + font + I + ';font-weight:700' + I + ';font-size:' + bFont + I + ';letter-spacing:0.03em' + I + ';text-transform:uppercase' + I + ';' +
            'padding:' + bPad + I + ';-webkit-border-radius:' + bRad + I + ';border-radius:' + bRad + I + ';border:1px solid ' + bBorder + I + ';background:' + bBg + I + ';color:#fff' + I + ';' +
            (c.btnBlur && c.btnStyle !== 'solid' ? bf('blur(16px) saturate(160%)') : bf('none')) +
            inlineFlex() + center() + 'white-space:nowrap' + I + ';margin-right:0.7em' + I + ';margin-bottom:0.5em' + I + ';' +
            tr('background-color 0.2s ease, border-color 0.2s ease, -webkit-transform 0.2s ease, transform 0.2s ease'));
        css += rule('.full-start__button svg, .full-start-new__button svg', 'width:1.3em' + I + ';height:1.3em' + I + ';margin-right:0.5em' + I + ';-webkit-flex-shrink:0' + I + ';flex-shrink:0' + I + ';');
        var fBg, fColor, fBorder;
        if (c.btnFocus === 'white') { fBg = '#ffffff'; fColor = '#000000'; fBorder = '#ffffff'; }
        else if (c.btnFocus === 'ring') { fBg = 'rgba(' + c.rgb + ',0.18)'; fColor = '#ffffff'; fBorder = c.accent; }
        else { fBg = c.accent; fColor = '#ffffff'; fBorder = 'rgba(255,255,255,0.35)'; }
        var focusBtnSel = '.full-start__button.focus, .full-start-new__button.focus';
        css += rule(focusBtnSel, 'background:' + fBg + I + ';color:' + fColor + I + ';border-color:' + fBorder + I + ';' + (c.btnFocus === 'ring' ? 'box-shadow:inset 0 0 0 1px ' + c.accent + I + ';' : '') +
            (c.lite ? '' : tf('scale(1.05)') + (c.btnFocus === 'ring' ? '' : 'box-shadow:0 8px 26px rgba(' + (c.btnFocus === 'white' ? '255,255,255' : c.rgb) + ',0.35)' + I + ';')));
        css += rule('.full-start__button.focus *, .full-start-new__button.focus *', 'color:' + fColor + I + ';');
        css += '@media (hover: hover) and (pointer: fine) {\n' + rule('.full-start__button:hover, .full-start-new__button:hover', 'background:' + fBg + I + ';color:' + fColor + I + ';border-color:' + fBorder + I + ';') + '}\n';

        // ── Side menu ──
        var mf = c.menuFocus === 'line'
            ? 'background:rgba(255,255,255,0.08)' + I + ';box-shadow:inset 0.25em 0 0 ' + c.accent + I + ';color:#fff' + I + ';'
            : 'background:' + c.accent + I + ';color:#fff' + I + ';';
        css += rule('.menu__item.focus, .menu__item.traverse, .menu__item.hover', mf);
        css += rule('.menu__item.focus .menu__ico, .menu__item.focus .menu__text', 'color:#fff' + I + ';');
        css += rule('.menu__item.focus .menu__ico svg', 'fill:#fff' + I + ';');
        if (c.sbFont !== 'native') css += rule('.menu__text', 'font-size:' + c.sbFont + I + ';');
        if (c.sbOpacity !== 'native') {
            var sbA = Math.max(0, Math.min(1, parseFloat(c.sbOpacity) || 0.45));
            var sbBlur = c.lite ? '0px' : c.sbBlur;
            if (sbBlur === '0px') sbA = Math.max(sbA, 0.8);
            css += rule('body:not(.light--version) .wrap__left', 'background:rgba(' + c.bgRgb + ',' + sbA.toFixed(2) + ')' + I + ';' + (sbBlur !== '0px' ? bf('blur(' + sbBlur + ')') : ''));
        }
        // Width: change the column, its offset and Lampa's open-menu shift together,
        // otherwise the menu would slide over the content.
        if (c.sbWidth !== 'native' && !c.touch) {
            var w = c.sbWidth;
            var wNum = parseFloat(w);
            css += rule('body:not(.menu--always):not(.light--version) .wrap__left', 'width:' + w + I + ';margin-left:-' + w + I + ';');
            css += rule('body.menu--open:not(.menu--always):not(.light--version) .wrap__left, body.menu--open:not(.menu--always):not(.light--version) .wrap__content', tf('translate3d(' + w + ',0,0)'));
            css += rule('body.menu--always.menu--open:not(.light--version) .wrap__left > .scroll', 'width:' + w + I + ';');
            css += rule('body.menu--always.menu--open:not(.light--version) .wrap__content', tf('translate3d(' + (wNum - 5) + 'em,0,0)'));
        }

        // ── Details overlay (sits above header/settings, below player/modal/selectbox) ──
        css += rule('.ntflx-overlay', 'position:fixed' + I + ';top:0' + I + ';left:0' + I + ';right:0' + I + ';bottom:0' + I + ';z-index:45' + I + ';background:rgba(' + c.bgRgb + ',0.97)' + I + ';overflow-y:auto' + I + ';overflow-x:hidden' + I + ';-webkit-overflow-scrolling:touch' + I + ';padding:5vh 5vw' + I + ';-webkit-box-sizing:border-box' + I + ';box-sizing:border-box' + I + ';font-family:' + font + I + ';color:#fff' + I + ';');
        css += rule('body.ntflx-overlay-open .head', 'visibility:hidden' + I + ';');
        css += rule('.ntflx-overlay__close', 'position:absolute' + I + ';top:4vh' + I + ';right:4vw' + I + ';padding:0.6em' + I + ';-webkit-border-radius:50%' + I + ';border-radius:50%' + I + ';cursor:pointer' + I + ';color:#fff' + I + ';z-index:2' + I + ';line-height:0' + I + ';');
        css += rule('.ntflx-overlay__close.focus', 'background:' + c.accent + I + ';');
        css += rule('.ntflx-overlay__wrap', 'max-width:62em' + I + ';margin:0 auto' + I + ';padding-top:2em' + I + ';');
        css += rule('.ntflx-overlay__head', 'text-align:center' + I + ';margin-bottom:2.5em' + I + ';');
        css += rule('.ntflx-overlay__logo', 'min-height:6em' + I + ';' + flex() + center() + '-webkit-box-pack:center' + I + ';-webkit-justify-content:center' + I + ';justify-content:center' + I + ';');
        css += rule('.ntflx-overlay__logo-img', 'max-height:8em' + I + ';max-width:80%' + I + ';object-fit:contain' + I + ';');
        css += rule('.ntflx-overlay__title', 'font-size:3em' + I + ';font-weight:900' + I + ';line-height:1' + I + ';margin:0' + I + ';text-transform:uppercase' + I + ';');
        css += rule('.ntflx-overlay__label', 'font-size:0.8em' + I + ';font-weight:900' + I + ';letter-spacing:0.25em' + I + ';text-transform:uppercase' + I + ';margin-top:0.8em' + I + ';');
        css += rule('.ntflx-overlay__grid', flex() + '-webkit-flex-wrap:wrap' + I + ';flex-wrap:wrap' + I + ';margin:0 -1.5em' + I + ';');
        css += rule('.ntflx-overlay__main', '-webkit-box-flex:2' + I + ';-webkit-flex:2 1 20em' + I + ';flex:2 1 20em' + I + ';padding:0 1.5em' + I + ';-webkit-box-sizing:border-box' + I + ';box-sizing:border-box' + I + ';');
        css += rule('.ntflx-overlay__side', '-webkit-box-flex:1' + I + ';-webkit-flex:1 1 14em' + I + ';flex:1 1 14em' + I + ';padding:0 1.5em' + I + ';-webkit-box-sizing:border-box' + I + ';box-sizing:border-box' + I + ';');
        css += rule('.ntflx-overlay__text', 'font-size:1.15em' + I + ';line-height:1.65' + I + ';color:rgba(255,255,255,0.85)' + I + ';margin-bottom:2em' + I + ';');
        css += rule('.ntflx-overlay__meta', flex() + '-webkit-flex-wrap:wrap' + I + ';flex-wrap:wrap' + I + ';');
        css += rule('.ntflx-overlay__cell', 'width:50%' + I + ';margin-bottom:1.6em' + I + ';padding-right:1em' + I + ';-webkit-box-sizing:border-box' + I + ';box-sizing:border-box' + I + ';');
        css += rule('.ntflx-overlay__cell-label', 'font-size:0.7em' + I + ';color:rgba(255,255,255,0.45)' + I + ';text-transform:uppercase' + I + ';letter-spacing:0.15em' + I + ';font-weight:900' + I + ';margin-bottom:0.6em' + I + ';');
        css += rule('.ntflx-overlay__cell-value', 'font-size:1.1em' + I + ';font-weight:600' + I + ';');
        css += rule('.ntflx-overlay__stars', 'color:#e5b109' + I + ';letter-spacing:2px' + I + ';');
        css += rule('.ntflx-overlay__actor', flex() + center() + 'margin-bottom:1em' + I + ';');
        css += rule('.ntflx-overlay__actor-img', 'width:2.8em' + I + ';height:2.8em' + I + ';-webkit-border-radius:50%' + I + ';border-radius:50%' + I + ';background:#222' + I + ';overflow:hidden' + I + ';-webkit-flex-shrink:0' + I + ';flex-shrink:0' + I + ';margin-right:1em' + I + ';');
        css += rule('.ntflx-overlay__actor-img img', 'width:100%' + I + ';height:100%' + I + ';object-fit:cover' + I + ';');
        css += rule('.ntflx-overlay__actor-name', 'font-weight:600' + I + ';');
        css += rule('.ntflx-overlay__actor-role', 'font-size:0.8em' + I + ';color:rgba(255,255,255,0.55)' + I + ';');

        // ── Lampa modals and tabs ──
        css += rule('.modal__content', 'background:rgba(' + c.bgRgb + ',0.96)' + I + ';' + (c.lite ? '' : bf('blur(20px)')) + '-webkit-border-radius:1.2em' + I + ';border-radius:1.2em' + I + ';border:1px solid rgba(255,255,255,0.08)' + I + ';');
        css += rule('.modal__title', 'font-family:' + font + I + ';font-weight:800' + I + ';');
        css += rule('.tabs__item.active, .tabs__item.focus', 'background:' + c.accent + I + ';color:#fff' + I + ';');
        css += rule('.settings-param-title span', 'color:' + c.accent + I + ';');

        // ── Phones ──
        css += '@media (max-width: 768px) {\n' +
            rule('.full-start-new__background, .full-start__background', 'display:none' + I + ';') +
            // Netflix-style phone hero: backdrop on top, centred logo and buttons over the fog
            rule('.full-start-new', 'padding:0 1em 1.5em' + I + ';') +
            rule('.full-start-new__body', flex() + '-webkit-box-align:end' + I + ';-webkit-align-items:flex-end' + I + ';align-items:flex-end' + I + ';-webkit-box-pack:center' + I + ';-webkit-justify-content:center' + I + ';justify-content:center' + I + ';min-height:68vh' + I + ';padding-top:4em' + I + ';-webkit-box-sizing:border-box' + I + ';box-sizing:border-box' + I + ';') +
            rule('.full-start-new__right, .full-start__right', 'max-width:100%' + I + ';width:100%' + I + ';margin:0' + I + ';padding:0' + I + ';background:none' + I + ';overflow:visible' + I + ';text-align:center' + I + ';' + center() + '-webkit-box-orient:vertical' + I + ';-webkit-flex-direction:column' + I + ';flex-direction:column' + I + ';' + flex()) +
            rule('.full-start-new__title img, .full-start__title img', 'margin:0 auto' + I + ';') +
            rule('.full-start-new__head', 'text-align:center' + I + ';') +
            rule('.full-start-new__buttons, .full-start__buttons', '-webkit-flex-wrap:wrap' + I + ';flex-wrap:wrap' + I + ';overflow:visible' + I + ';-webkit-box-pack:center' + I + ';-webkit-justify-content:center' + I + ';justify-content:center' + I + ';') +
            rule('.full-start__button, .full-start-new__button', 'margin-right:0.5em' + I + ';margin-bottom:0.5em' + I + ';') +
            rule('.ntflx-overlay', 'padding:4vh 5vw 8vh' + I + ';') +
            rule('.ntflx-overlay__title', 'font-size:2em' + I + ';') +
            rule('.ntflx-overlay__wrap', 'padding-top:3.5em' + I + ';') +
            rule('.ntflx-overlay__close', 'position:fixed' + I + ';top:1em' + I + ';right:1em' + I + ';background:rgba(255,255,255,0.12)' + I + ';') +
            rule('.ntflx-overlay__grid', 'margin:0' + I + ';') +
            rule('.ntflx-overlay__main, .ntflx-overlay__side', 'padding:0' + I + ';-webkit-flex-basis:100%' + I + ';flex-basis:100%' + I + ';') +
            '}\n';
        css += '@media (max-width: 576px) {\n' +
            rule('.full-start-new__title, .full-start__title', 'font-size:1.8em' + I + ';') +
            rule('.ntflx-overlay__cell', 'width:100%' + I + ';') +
            '}\n';

        // ── Lite: switch off what costs GPU on old TVs ──
        if (c.lite) {
            css += rule('.card, .card__view, .full-start__button, .full-start-new__button, .menu__item', 'will-change:auto' + I + ';');
            css += rule('.full-start-new__background img, .full-start__background img', '-webkit-filter:none' + I + ';filter:none' + I + ';');
        }

        return css;
    }

    function injectCSS() {
        if (!window.Lampa || !Lampa.Storage) return;
        var c = readConfig();
        removeNode(document.getElementById(STYLE_ID));
        removeNode(document.getElementById('ntflx-premium-v8')); // older builds
        var style = document.createElement('style');
        style.id = STYLE_ID;
        style.type = 'text/css';
        var css = buildCSS(c);
        if (style.styleSheet) style.styleSheet.cssText = css; else style.appendChild(document.createTextNode(css));
        document.head.appendChild(style);
        if (document.body) {
            var cls = document.body.className.replace(/\s*ntflx-lite/g, '');
            document.body.className = cls + (c.lite ? ' ntflx-lite' : '');
        }
    }

    // ─────────────────────────────────────────────────────────────────
    //  SECTION 7 — SETTINGS  (grouped into sections)
    // ─────────────────────────────────────────────────────────────────

    function opts(pairs) {
        var o = {};
        for (var i = 0; i < pairs.length; i += 2) o[pairs[i]] = pairs[i + 1];
        return o;
    }

    function initSettings() {
        if (!window.Lampa || !Lampa.SettingsApi) return;
        var COMP = 'ntflx_premium';

        Lampa.SettingsApi.addComponent({
            component: COMP,
            name: t('ps_title'),
            icon: '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"></rect><path d="M9 7v10M15 7v10M9 7l6 10"></path></svg>'
        });

        var sizes = opts(['80px', t('xs'), '120px', t('s'), '160px', t('m'), '200px', t('l'), '260px', t('xl')]);

        var groups = [
            ['sec_general', [
                { name: 'ntflx_perf_mode', values: opts(['auto', t('perf_auto'), 'quality', t('perf_quality'), 'lite', t('perf_lite')]), def: 'auto', title: 'perf_mode', descr: 'perf_mode_d' },
                { name: 'ntflx_accent_color', values: opts(['#e50914', t('red'), '#d4af37', t('gold'), '#c0c0c0', t('silver'), '#007aff', t('blue'), '#7b5cff', t('purple'), '#2ecc71', t('green'), '#ff7a18', t('orange'), '#ff2d78', t('pink')]), def: '#e50914', title: 'accent_color' },
                { name: 'ntflx_font_family', values: opts(['Montserrat', 'Montserrat', 'Inter', 'Inter', 'Roboto', 'Roboto', 'Open Sans', 'Open Sans', 'Manrope', 'Manrope', 'system', t('font_system')]), def: 'Montserrat', title: 'font_family' },
                { name: 'ntflx_bg_tone', values: opts(['black', t('bg_black'), 'graphite', t('bg_graphite'), 'midnight', t('bg_midnight')]), def: 'black', title: 'bg_tone' }
            ]],
            ['sec_hero', [
                { name: 'ntflx_hero_info', values: opts(['minimal', t('hero_minimal'), 'full', t('hero_full')]), def: 'minimal', title: 'hero_info' },
                { name: 'ntflx_logo_height', values: sizes, def: '200px', title: 'logo_height' },
                { name: 'ntflx_logo_lang', values: opts(['auto', t('auto'), 'uk', 'Українська', 'ru', 'Русский', 'en', 'English']), def: 'auto', title: 'logo_lang' },
                { name: 'ntflx_fog', values: opts(['light', t('light'), 'medium', t('medium'), 'strong', t('strong')]), def: 'medium', title: 'fog' },
                { name: 'ntflx_rating_set', values: opts(['all', t('r_all'), 'no_kp', t('r_no_kp'), 'west', t('r_west'), 'tmdb', t('r_tmdb'), 'none', t('r_none')]), def: 'no_kp', title: 'rating_set' }
            ]],
            ['sec_buttons', [
                { name: 'ntflx_btn_style', values: opts(['glass', t('btn_glass'), 'outline', t('btn_outline'), 'solid', t('btn_solid')]), def: 'glass', title: 'btn_style' },
                { name: 'ntflx_btn_opacity', values: opts(['0.08', '8%', '0.12', '12%', '0.18', '18%', '0.28', '28%', '0.4', '40%', '0.6', '60%']), def: '0.18', title: 'btn_opacity' },
                { name: 'ntflx_btn_blur', values: opts(['on', t('on'), 'off', t('off')]), def: 'on', title: 'btn_blur' },
                { name: 'ntflx_btn_shape', values: opts(['pill', t('shape_pill'), 'round', t('shape_round'), 'square', t('shape_square')]), def: 'pill', title: 'btn_shape' },
                { name: 'ntflx_btn_focus', values: opts(['accent', t('focus_accent'), 'white', t('focus_white'), 'ring', t('focus_ring')]), def: 'accent', title: 'btn_focus' },
                { name: 'ntflx_btn_size', values: opts(['s', t('s'), 'm', t('m'), 'l', t('l')]), def: 'm', title: 'btn_size' }
            ]],
            ['sec_cards', [
                { name: 'ntflx_card_scale', values: opts(['1', t('off'), '1.05', '1.05x', '1.08', '1.08x', '1.12', '1.12x', '1.18', '1.18x', '1.25', '1.25x']), def: '1.08', title: 'card_scale' },
                { name: 'ntflx_neighbor_shift', values: opts(['on', t('on'), 'off', t('off')]), def: 'on', title: 'neighbor_shift', descr: 'neighbor_shift_d' },
                { name: 'ntflx_card_radius', values: opts(['0px', t('square'), '4px', t('s'), '8px', t('m'), '12px', t('l'), '16px', t('xl')]), def: '8px', title: 'card_radius' },
                { name: 'ntflx_card_border_focus', values: opts(['accent', t('accent'), 'white', t('white'), 'transparent', t('transparent')]), def: 'accent', title: 'card_border_focus' },
                { name: 'ntflx_card_border_idle', values: opts(['transparent', t('transparent'), 'white', t('white'), 'black', t('black'), 'accent', t('accent')]), def: 'transparent', title: 'card_border_idle' },
                { name: 'ntflx_card_glow', values: opts(['on', t('on'), 'off', t('off')]), def: 'on', title: 'card_glow' },
                { name: 'ntflx_badge_style', values: opts(['color', t('badge_color'), 'accent', t('badge_accent'), 'hidden', t('hidden')]), def: 'color', title: 'badge_style' },
                { name: 'ntflx_card_titles', values: opts(['on', t('on'), 'off', t('off')]), def: 'on', title: 'card_titles' }
            ]],
            ['sec_sidebar', [
                { name: 'ntflx_sidebar_width', values: opts(['native', t('native'), '13em', t('compact'), '17em', t('wide'), '19em', t('xl')]), def: 'native', title: 'sb_width' },
                { name: 'ntflx_sidebar_opacity', values: opts(['native', t('native'), '0.15', t('clear'), '0.45', t('glassy'), '0.75', t('dark_glass'), '0.95', t('solid')]), def: '0.45', title: 'sb_opacity' },
                { name: 'ntflx_backdrop_blur', values: opts(['0px', t('off'), '10px', t('light'), '30px', t('medium'), '50px', t('strong')]), def: '30px', title: 'sb_blur' },
                { name: 'ntflx_font_size_sidebar', values: opts(['native', t('native'), '0.9em', t('s'), '1.0em', t('m'), '1.1em', t('l'), '1.2em', t('xl')]), def: 'native', title: 'sb_font' },
                { name: 'ntflx_menu_focus', values: opts(['fill', t('menu_fill'), 'line', t('menu_line')]), def: 'fill', title: 'menu_focus' }
            ]]
        ];

        function onChange() {
            // Badge colors are inline: clear them so the new style applies
            var colored = document.querySelectorAll('.card__vote[data-ntflx-colored]');
            for (var i = 0; i < colored.length; i++) {
                colored[i].removeAttribute('data-ntflx-colored');
                colored[i].style.removeProperty('background');
                colored[i].style.removeProperty('color');
            }
            injectCSS();
        }

        for (var g = 0; g < groups.length; g++) {
            Lampa.SettingsApi.addParam({
                component: COMP,
                param: { name: 'ntflx_section_' + g, type: 'title' },
                field: { name: t(groups[g][0]) }
            });
            var items = groups[g][1];
            for (var p = 0; p < items.length; p++) {
                var it = items[p];
                var field = { name: t(it.title) };
                if (it.descr) field.description = t(it.descr);
                Lampa.SettingsApi.addParam({
                    component: COMP,
                    param: { name: it.name, type: 'select', values: it.values, 'default': it.def },
                    field: field,
                    onChange: onChange
                });
            }
        }
    }

    // ─────────────────────────────────────────────────────────────────
    //  SECTION 8 — BOOTSTRAP
    // ─────────────────────────────────────────────────────────────────

    function bootstrap() {
        if (window.__ntflx_premium_loaded) return;
        window.__ntflx_premium_loaded = true;
        window.__ntflx_premium_v8 = true; // keeps an older build from loading twice

        initSettings();
        injectCSS();
        initHeroProcessor();
        initCardProcessor();
        initScrollFog();
        runFpsProbe();

        if (Lampa.Storage && Lampa.Storage.listener) {
            Lampa.Storage.listener.follow('change', function (e) {
                if (e && e.name && (e.name.indexOf('ntflx_') === 0 && e.name.indexOf('ntflx_logo_v7_') !== 0 || e.name === 'light_version')) injectCSS();
            });
        }

        // Rotation / resize on phones and tablets changes the layout rules
        var rt = null;
        window.addEventListener('resize', function () {
            clearTimeout(rt);
            rt = setTimeout(injectCSS, 300);
        });

        console.log('[NTFLX Premium] v' + VERSION + (isLite() ? ' (lite mode)' : ''));
    }

    function start() {
        if (window.appready) { bootstrap(); return; }
        Lampa.Listener.follow('app', function (e) { if (e.type === 'ready') bootstrap(); });
        setTimeout(function () { if (window.appready) bootstrap(); }, 1500);
    }

    if (window.Lampa && Lampa.Listener) {
        start();
    } else {
        var poll = setInterval(function () {
            if (typeof Lampa !== 'undefined' && Lampa.Listener) {
                clearInterval(poll);
                start();
            }
        }, 200);
    }
})();
