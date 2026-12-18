(function () {
    var lang = window.AITE_LANG || 'ja';
    var i18n = window.AITE_I18N || {};
    // Replaces each %d / %s placeholder in order with the next argument.
    var tr = function (key) {
        var text = i18n[key] || key;
        Array.prototype.slice.call(arguments, 1).forEach(function (value) {
            text = text.replace(/%[ds]/, function () { return String(value); });
        });
        return text;
    };
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var ymd = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
    var weekdays = tr('js.weekdays_short').split(',');
    // All times use a 5-minute grid; an "index" or "unit" is minutes / SLOT_MINUTES.
    var SLOT_MINUTES = 5;
    var DAY_MINUTES = 24 * 60;
    var DAY_UNITS = DAY_MINUTES / SLOT_MINUTES;
    var UNITS_PER_HOUR = 60 / SLOT_MINUTES;
    var FRAME_START_MINUTES = 6 * 60;
    var FRAME_START_UNITS = FRAME_START_MINUTES / SLOT_MINUTES;
    var CREATE_STANDARD_START_UNITS = 7 * UNITS_PER_HOUR;
    var CREATE_STANDARD_END_UNITS = 21 * UNITS_PER_HOUR;
    var CREATE_STANDARD_UNITS = CREATE_STANDARD_END_UNITS - CREATE_STANDARD_START_UNITS;
    var clockText = function (minutes) {
        return pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60);
    };
    var timeText = function (index) {
        return clockText(index * SLOT_MINUTES);
    };
    var slotText = function (date, start, end) {
        return date + ' ' + timeText(start) + '-' + timeText(end);
    };
    var dateFromText = function (dateText) {
        var m = String(dateText || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
        return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
    };
    var dateLabel = function (dateText) {
        var m = String(dateText || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!m) return dateText;
        var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
        if (lang === 'en') return m[1] + '/' + m[2] + '/' + m[3] + ' (' + weekdays[d.getDay()] + ')';
        return m[1] + '/' + m[2] + '/' + m[3] + '（' + weekdays[d.getDay()] + '）';
    };
    var isoWithWeekday = function (dateText) {
        var d = dateFromText(dateText);
        if (!d) return dateText;
        return dateText + (lang === 'en' ? ' (' + weekdays[d.getDay()] + ')' : '（' + weekdays[d.getDay()] + '）');
    };
    var slotLabel = function (text) {
        var parsed = parseSlot(text);
        if (parsed) return dateLabel(parsed.date) + ' ' + timeText(parsed.start) + '-' + timeText(parsed.end);
        if (parseDateSlot(text)) return dateLabel(text);
        return text;
    };
    var monthLabelText = function (date, year, month) {
        if (lang === 'en') return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        return year + tr('js.year_suffix') + ' ' + (month + 1) + tr('js.month_suffix');
    };
    var labelStepForWidth = function (width) {
        if (width < 430) return 4;
        if (width < 680) return 2;
        return 1;
    };
    var toHalfWidth = function (text) {
        return String(text == null ? '' : text).replace(/[！-～]/g, function (ch) {
            return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0);
        }).replace(/　/g, ' ');
    };
    // Accepts loose input ("2026/7/1 9:00〜10:00", "2026-07-01T13:00-14:00") and returns the canonical form.
    var normalizeSlotLine = function (text) {
        var s = toHalfWidth(text).trim();
        s = s.replace(/[〜~–—−―]/g, '-');
        s = s.replace(/^(\d{4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})/, function (_, y, m, d) { return y + '-' + pad(m) + '-' + pad(d); });
        s = s.replace(/^(\d{4}-\d{2}-\d{2})T/, '$1 ');
        s = s.replace(/\s*-\s*(?=\d{1,2}:\d{2}$)/, '-');
        return s.replace(/\s+/g, ' ');
    };
    var parseLines = function (text) {
        var seen = {};
        return String(text || '').split(/\r?\n/).map(normalizeSlotLine).filter(function (s) {
            if (!s || seen[s]) return false;
            seen[s] = true;
            return true;
        });
    };
    var parseDateSlot = function (text) {
        var value = String(text || '').trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
        var d = dateFromText(value);
        if (!d || ymd(d) !== value) return null;
        return { date: value };
    };
    var parseSlot = function (text) {
        var m = String(text).match(/^(\d{4}-\d{2}-\d{2})\s+(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/);
        if (!m || !parseDateSlot(m[1])) return null;
        var startHour = Number(m[2]);
        var startMinute = Number(m[3]);
        var endHour = Number(m[4]);
        var endMinute = Number(m[5]);
        if (startHour < 0 || startHour > 24 || endHour < 0 || endHour > 24) return null;
        if (startMinute < 0 || startMinute > 59 || endMinute < 0 || endMinute > 59) return null;
        if ((startHour === 24 && startMinute !== 0) || (endHour === 24 && endMinute !== 0)) return null;
        var start = (startHour * 60 + startMinute) / SLOT_MINUTES;
        var end = (endHour * 60 + endMinute) / SLOT_MINUTES;
        if (start < 0 || end > DAY_UNITS || end <= start || Math.floor(start) !== start || Math.floor(end) !== end) return null;
        return {
            date: m[1],
            start: start,
            end: end
        };
    };
    // "13:05", "9:00", "13:05:00", "24:00" → minutes after midnight, or null.
    var parseClock = function (text) {
        var m = toHalfWidth(text).trim().match(/^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/);
        if (!m) return null;
        var hour = Number(m[1]);
        var minute = Number(m[2]);
        if (hour > 24 || minute > 59 || (hour === 24 && minute !== 0)) return null;
        return hour * 60 + minute;
    };
    // Also accepts ISO-like "2026-07-01T13:00:00+09:00" (the offset is ignored: times are local to the event).
    var parseDateTimeish = function (value) {
        var s = toHalfWidth(value).trim();
        var m = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?)(?:Z|[+\-]\d{2}:?\d{2})?$/);
        if (m) return { date: m[1], minutes: parseClock(m[2]) };
        return { date: null, minutes: parseClock(s) };
    };
    var normalizeDateText = function (value) {
        var s = normalizeSlotLine(value);
        var m = s.match(/^(\d{4}-\d{2}-\d{2})/);
        return m && parseDateSlot(m[1]) ? m[1] : null;
    };
    var normalizeStatus = function (value) {
        var v = String(value || '').trim().toLowerCase();
        if (['o', 'ok', 'yes', 'available', 'true', '○', '◯', '〇'].indexOf(v) >= 0) return 'o';
        if (['maybe', 'tentative', '△', '未定'].indexOf(v) >= 0) return 'maybe';
        if (['x', 'no', 'unavailable', 'false', '×', '✕', '✖'].indexOf(v) >= 0) return 'x';
        return null;
    };
    var icon = function (name) {
        var el = document.createElement('span');
        el.className = 'icon icon-' + name;
        el.setAttribute('aria-hidden', 'true');
        return el;
    };
    // Grid lines are drawn on the cell whose end falls on the half hour / hour.
    var tickClass = function (endUnit) {
        var minutes = endUnit * SLOT_MINUTES;
        if (minutes % 60 === 0) return ' tick-hour';
        if (minutes % 30 === 0) return ' tick-half';
        return '';
    };

    // Interval helpers. Ranges are {start, end} in minutes, end exclusive.
    var mergeIntervals = function (list) {
        return list.filter(function (r) { return r && r.end > r.start; }).map(function (r) {
            return { start: r.start, end: r.end };
        }).sort(function (a, b) {
            return a.start - b.start || a.end - b.end;
        }).reduce(function (merged, r) {
            var last = merged[merged.length - 1];
            if (last && r.start <= last.end) last.end = Math.max(last.end, r.end);
            else merged.push(r);
            return merged;
        }, []);
    };
    var subtractIntervals = function (ranges, blocks) {
        var result = mergeIntervals(ranges);
        mergeIntervals(blocks).forEach(function (block) {
            var next = [];
            result.forEach(function (r) {
                if (block.end <= r.start || block.start >= r.end) {
                    next.push(r);
                    return;
                }
                if (block.start > r.start) next.push({ start: r.start, end: block.start });
                if (block.end < r.end) next.push({ start: block.end, end: r.end });
            });
            result = next;
        });
        return result;
    };
    var clipIntervals = function (ranges, start, end) {
        return ranges.map(function (r) {
            return { start: Math.max(start, r.start), end: Math.min(end, r.end) };
        }).filter(function (r) { return r.end > r.start; });
    };
    // Rounds inward so a buffer is never shortened by rounding.
    var snapInterval = function (r) {
        var start = Math.ceil(r.start / SLOT_MINUTES) * SLOT_MINUTES;
        var end = Math.floor(r.end / SLOT_MINUTES) * SLOT_MINUTES;
        return end > start ? { start: start, end: end } : null;
    };
    var sameIntervals = function (a, b) {
        return a.length === b.length && a.every(function (r, i) {
            return r.start === b[i].start && r.end === b[i].end;
        });
    };

    var eventTitle = function (event) {
        return String((event && (event.title || event.name || event.summary || event.schedule_name || event.scheduleName)) || tr('js.busy_default_title'));
    };
    var eventStart = function (event) {
        return event ? (event.start || event.from || event.start_time || event.startTime || '') : '';
    };
    var eventEnd = function (event) {
        return event ? (event.end || event.to || event.end_time || event.endTime || '') : '';
    };
    var pickArray = function (source, keys) {
        if (!source || typeof source !== 'object') return [];
        for (var i = 0; i < keys.length; i++) {
            if (Array.isArray(source[keys[i]])) return source[keys[i]];
        }
        return [];
    };

    // AI answers often come wrapped in ```json fences, with prose around them, smart quotes or
    // trailing commas. Try the strict parse first, then progressively more forgiving ones.
    var parseAiJson = function (text) {
        var source = String(text || '').trim();
        var fenced = source.match(/```(?:json|JSON)?\s*([\s\S]*?)```/);
        if (fenced) source = fenced[1].trim();
        var attempts = [source];
        var first = source.search(/[\[{]/);
        var last = Math.max(source.lastIndexOf(']'), source.lastIndexOf('}'));
        if (first >= 0 && last > first) attempts.push(source.slice(first, last + 1));
        var firstError = null;
        for (var pass = 0; pass < 2; pass++) {
            for (var i = 0; i < attempts.length; i++) {
                var candidate = attempts[i];
                if (pass === 1) {
                    candidate = candidate
                        .replace(/[“”„‟″＂]/g, '"')
                        .replace(/[‘’‚‛′]/g, "'")
                        .replace(/,\s*([\]}])/g, '$1');
                }
                try {
                    return JSON.parse(candidate);
                } catch (e) {
                    firstError = firstError || e;
                }
            }
        }
        throw firstError || new Error(tr('js.json_array_error'));
    };

    // Answers can name a candidate by slot_id or just by date; these read the parts both forms share.
    var answerItemRanges = function (item) {
        var raw = item.ok_ranges || item.ranges || item.available || item.available_ranges;
        if (Array.isArray(raw)) return raw;
        if ((item.start || item.from) && (item.end || item.to)) return [{ start: item.start || item.from, end: item.end || item.to }];
        return [];
    };
    var answerItemDate = function (item) {
        var direct = normalizeDateText(item.date || item.day || '');
        if (direct) return direct;
        var ranges = answerItemRanges(item);
        for (var i = 0; i < ranges.length; i++) {
            var fromRange = ranges[i] && typeof ranges[i] === 'object' ? parseDateTimeish(ranges[i].start || ranges[i].from).date : null;
            if (fromRange) return normalizeDateText(fromRange);
        }
        return null;
    };
    var answerItemBusy = function (item) {
        var raw = item.busy_events || item.busy || item.unavailable || item.unavailable_events || item.events || [];
        return (Array.isArray(raw) ? raw : []).filter(function (event) { return event && typeof event === 'object'; });
    };

    // event.php#answer=2026-07-01T13:00-14:00,2026-07-02T10:00-12:00 (or dates, or "none", or JSON).
    // Returns answer items covering every candidate date, so the link replaces the whole answer.
    var parseAnswerLink = function (text, slotDates, dateOnly) {
        var s = toHalfWidth(text).trim();
        if (!s) return null;
        if (/^[\[{]/.test(s)) {
            var parsed = parseAiJson(s);
            var items = Array.isArray(parsed) ? parsed : pickArray(parsed, ['answers', 'slots', 'items', 'availability']);
            return items.length ? { items: items, invalid: 0, unmatched: 0 } : null;
        }
        var tokens = /^none$/i.test(s) ? [] : s.split(/[,;\s]+/).filter(Boolean);
        var byDate = {};
        var invalid = 0;
        var unmatched = 0;
        tokens.forEach(function (token) {
            var date = null;
            var range = null;
            if (dateOnly) {
                date = normalizeDateText(token);
            } else {
                var m = token.match(/^(\d{4}-\d{1,2}-\d{1,2})[T_](\d{1,2}):?(\d{2})-(\d{1,2}):?(\d{2})$/);
                if (m) {
                    date = normalizeDateText(m[1]);
                    var start = parseClock(m[2] + ':' + m[3]);
                    var end = parseClock(m[4] + ':' + m[5]);
                    range = start !== null && end !== null && end > start ? { start: clockText(start), end: clockText(end) } : null;
                    if (!range) date = null;
                }
            }
            if (!date) {
                invalid++;
                return;
            }
            if (slotDates.indexOf(date) < 0) {
                unmatched++;
                return;
            }
            byDate[date] = byDate[date] || [];
            if (range) byDate[date].push(range);
        });
        if (tokens.length && invalid === tokens.length) return null;
        return {
            items: slotDates.map(function (date) {
                return dateOnly
                    ? { date: date, status: byDate[date] ? 'o' : 'x', busy_events: [] }
                    : { date: date, ok_ranges: byDate[date] || [], busy_events: [] };
            }),
            invalid: invalid,
            unmatched: unmatched
        };
    };

    var responseSlotDates = function (config) {
        var dates = [];
        ((config && config.slots) || []).forEach(function (slot) {
            var parsed = parseSlot(slot.text) || parseDateSlot(slot.text);
            if (parsed && dates.indexOf(parsed.date) < 0) dates.push(parsed.date);
        });
        return dates;
    };

    var decodeLinkPart = function (raw) {
        try {
            return decodeURIComponent(raw);
        } catch (e) {
            return raw;
        }
    };

    var browserTimezone = function () {
        try {
            return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
        } catch (e) {
            return '';
        }
    };
    var timezoneOffsetMinutes = function (timeZone) {
        try {
            var now = new Date();
            var local = new Date(now.toLocaleString('en-US', { timeZone: timeZone }));
            var utc = new Date(now.toLocaleString('en-US', { timeZone: 'UTC' }));
            return Math.round((local - utc) / 60000);
        } catch (e) {
            return null;
        }
    };

    // Leaving the page with unsaved input asks for confirmation.
    var unsaved = { dirty: false, submitting: false };
    function markDirty() {
        unsaved.dirty = true;
    }
    window.addEventListener('beforeunload', function (e) {
        if (!unsaved.dirty || unsaved.submitting) return;
        e.preventDefault();
        e.returnValue = '';
    });

    function copyText(text) {
        function fallback() {
            var active = document.activeElement;
            var area = document.createElement('textarea');
            area.value = text;
            area.setAttribute('readonly', '');
            area.style.position = 'fixed';
            area.style.opacity = '0';
            document.body.appendChild(area);
            area.select();
            var ok = false;
            try {
                ok = document.execCommand('copy');
            } catch (e) {
                ok = false;
            }
            document.body.removeChild(area);
            if (active && active.focus) active.focus();
            return ok ? Promise.resolve() : Promise.reject(new Error('copy failed'));
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(text).catch(fallback);
        }
        return fallback();
    }

    function flashButton(button, text, duration) {
        if (!button.dataset.defaultText) button.dataset.defaultText = button.textContent;
        button.textContent = text;
        button.classList.add('copied');
        window.clearTimeout(button.flashTimer);
        button.flashTimer = window.setTimeout(function () {
            button.textContent = button.dataset.defaultText;
            button.classList.remove('copied');
        }, duration || 1800);
    }

    // Claude and ChatGPT accept ?q= to open a new chat with the prompt filled in (not sent).
    // Gemini has no such parameter, so it opens empty and the user pastes the copied prompt.
    var AI_SERVICES = {
        claude: { name: 'Claude', base: 'https://claude.ai/new', prefill: 'https://claude.ai/new?q=', maxUrl: 14000 },
        chatgpt: { name: 'ChatGPT', base: 'https://chatgpt.com/', prefill: 'https://chatgpt.com/?q=', maxUrl: 8000 },
        gemini: { name: 'Gemini', base: 'https://gemini.google.com/app', prefill: null, maxUrl: 0 }
    };

    function aiServiceLink(key, prompt) {
        var service = AI_SERVICES[key];
        if (!service) return null;
        if (service.prefill && prompt) {
            var url = service.prefill + encodeURIComponent(prompt);
            if (url.length <= service.maxUrl) return { url: url, prefilled: true, name: service.name };
        }
        return { url: service.base, prefilled: false, name: service.name };
    }

    // Wires the "open an AI directly" buttons. Each click also copies the prompt, so pasting works
    // when the prompt is too long for the URL or the service cannot prefill.
    function initAiOpenLinks(container, getPrompt, onUnavailable) {
        if (!container) return { update: function () {} };
        var links = Array.prototype.slice.call(container.querySelectorAll('[data-ai-service]'));
        var step = container.parentNode;
        var message = step ? step.querySelector('[data-ai-link-message]') : null;

        function update(prompt) {
            links.forEach(function (link) {
                var target = aiServiceLink(link.dataset.aiService, prompt);
                if (!target) return;
                link.href = target.url;
                link.dataset.prefilled = target.prefilled ? '1' : '0';
            });
        }

        links.forEach(function (link) {
            link.addEventListener('click', function (e) {
                var prompt = getPrompt();
                if (!prompt) {
                    e.preventDefault();
                    if (onUnavailable) onUnavailable();
                    return;
                }
                update(prompt);
                var target = aiServiceLink(link.dataset.aiService, prompt);
                copyText(prompt).catch(function () {});
                if (message && target) message.textContent = tr(target.prefilled ? 'js.ai_link_opened' : 'js.ai_link_paste', target.name);
            });
        });
        return { update: update };
    }

    var focusableSelector = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

    function visibleFocusables(root) {
        return Array.prototype.slice.call(root.querySelectorAll(focusableSelector)).filter(function (el) {
            return el.offsetParent !== null || el === document.activeElement;
        });
    }

    function topmostDialog() {
        var open = document.querySelectorAll('.modal-backdrop:not([hidden])');
        return open.length ? open[open.length - 1] : null;
    }

    // Modal behaviour shared by every dialog: focus moves in and back, Tab stays inside,
    // Escape and a click on the backdrop close it (a drag that ends on the backdrop does not).
    function setupDialog(backdrop, options) {
        options = options || {};
        var returnFocus = null;
        var pointerStartedOnBackdrop = false;

        function open(trigger) {
            if (!backdrop.hidden) return;
            returnFocus = trigger || document.activeElement;
            backdrop.hidden = false;
            document.body.classList.add('modal-open');
            if (options.onOpen) options.onOpen();
            var target = (options.initialFocus && options.initialFocus()) || visibleFocusables(backdrop)[0];
            if (target) target.focus();
        }

        function close() {
            if (backdrop.hidden) return;
            backdrop.hidden = true;
            if (!topmostDialog()) document.body.classList.remove('modal-open');
            if (options.onClose) options.onClose();
            if (returnFocus && document.contains(returnFocus) && returnFocus.offsetParent !== null) returnFocus.focus();
            returnFocus = null;
        }

        backdrop.addEventListener('pointerdown', function (e) {
            pointerStartedOnBackdrop = e.target === backdrop;
        });
        backdrop.addEventListener('click', function (e) {
            if (e.target === backdrop && pointerStartedOnBackdrop) close();
            pointerStartedOnBackdrop = false;
        });
        backdrop.addEventListener('keydown', function (e) {
            if (e.key !== 'Tab') return;
            var items = visibleFocusables(backdrop);
            if (!items.length) return;
            var first = items[0];
            var last = items[items.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && !backdrop.hidden && topmostDialog() === backdrop) {
                e.preventDefault();
                close();
            }
        });
        Array.prototype.forEach.call(backdrop.querySelectorAll('[data-dialog-close]'), function (button) {
            button.addEventListener('click', close);
        });
        return { open: open, close: close, isOpen: function () { return !backdrop.hidden; } };
    }

    // In-page replacement for window.confirm(). Resolves true only when the user confirms.
    function aiteConfirm(options) {
        return new Promise(function (resolve) {
            var backdrop = document.createElement('div');
            backdrop.className = 'modal-backdrop confirm-backdrop';
            backdrop.hidden = true;
            var card = document.createElement('section');
            card.className = 'card stack modal-card warning-modal';
            card.setAttribute('role', 'alertdialog');
            card.setAttribute('aria-modal', 'true');
            var id = 'aiteConfirm' + Date.now();
            var title = document.createElement('h2');
            title.id = id + 'Title';
            title.textContent = options.title || '';
            card.setAttribute('aria-labelledby', title.id);
            card.appendChild(title);
            if (options.message) {
                var body = document.createElement('p');
                body.id = id + 'Body';
                body.textContent = options.message;
                card.setAttribute('aria-describedby', body.id);
                card.appendChild(body);
            }
            var actions = document.createElement('div');
            actions.className = 'modal-actions';
            var cancel = document.createElement('button');
            cancel.type = 'button';
            cancel.className = 'button secondary';
            cancel.textContent = options.cancelLabel || tr('js.confirm_cancel');
            var ok = document.createElement('button');
            ok.type = 'button';
            ok.className = options.danger ? 'button danger' : 'button primary';
            ok.textContent = options.okLabel || tr('js.confirm_ok');
            actions.appendChild(cancel);
            actions.appendChild(ok);
            card.appendChild(actions);
            backdrop.appendChild(card);
            document.body.appendChild(backdrop);

            var settled = false;
            function finish(value) {
                if (settled) return;
                settled = true;
                resolve(value);
            }
            var dialog = setupDialog(backdrop, {
                initialFocus: function () { return options.danger ? cancel : ok; },
                onClose: function () {
                    finish(false);
                    window.setTimeout(function () {
                        if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
                    }, 0);
                }
            });
            cancel.addEventListener('click', function () { dialog.close(); });
            ok.addEventListener('click', function () {
                finish(true);
                dialog.close();
            });
            dialog.open(document.activeElement);
        });
    }

    // Posts a form with format=json so validation errors come back without losing what was entered.
    function submitFormAsJson(form, button, onError) {
        var data = new FormData(form);
        data.set('format', 'json');
        var label = button ? button.textContent : '';
        if (button) {
            button.disabled = true;
            button.textContent = tr('js.submitting');
        }
        unsaved.submitting = true;
        return fetch(form.getAttribute('action'), {
            method: 'POST',
            body: data,
            headers: { Accept: 'application/json' },
            credentials: 'same-origin'
        }).then(function (response) {
            return response.json().catch(function () {
                throw new Error(tr('js.network_error'));
            }).then(function (json) {
                if (!response.ok || !json || !json.ok) throw new Error((json && json.error) || tr('js.network_error'));
                if (typeof json.redirect !== 'string' || !/^(event|admin)\.php\?/.test(json.redirect)) throw new Error(tr('js.network_error'));
                return json;
            });
        }).then(function (json) {
            window.location.href = json.redirect;
        }).catch(function (error) {
            unsaved.submitting = false;
            if (button) {
                button.disabled = false;
                button.textContent = label;
            }
            onError(error instanceof TypeError ? tr('js.network_error') : (error.message || tr('js.network_error')));
        });
    }

    function initCreate() {
        var form = document.getElementById('createForm');
        if (!form) return null;

        var config = window.AITE_CREATE_CONFIG || {};
        var maxSlots = Number(config.maxSlots || 300);
        var calendar = document.getElementById('calendar');
        var monthLabel = document.getElementById('monthLabel');
        var timelineWrap = document.getElementById('timelineWrap');
        var timeline = document.getElementById('timeline');
        var timelineTitle = document.getElementById('timelineTitle');
        var timelineRangeToggle = document.getElementById('timelineRangeToggle');
        var timelineStartInput = document.getElementById('timelineStart');
        var timelineEndInput = document.getElementById('timelineEnd');
        var timelineAddButton = document.getElementById('timelineAdd');
        var selectedSlots = document.getElementById('selectedSlots');
        var selectedCount = document.getElementById('selectedCount');
        var slotMessage = document.getElementById('slotMessage');
        var slotsInput = document.getElementById('slotsInput');
        var manualToggle = document.getElementById('manualToggle');
        var manualPanel = document.getElementById('manualPanel');
        var manualSlots = document.getElementById('manualSlots');
        var manualMessage = document.getElementById('manualMessage');
        var titleInput = document.getElementById('eventTitle');
        var slotSection = document.getElementById('slotSection');
        var submitButton = document.getElementById('createSubmit');
        var createError = document.getElementById('createError');
        var descriptionToggle = document.getElementById('descriptionToggle');
        var descriptionPanel = document.getElementById('descriptionPanel');
        var descriptionInput = descriptionPanel ? descriptionPanel.querySelector('textarea[name="description"]') : null;
        var minDurationToggle = document.getElementById('minDurationToggle');
        var minDurationPanel = document.getElementById('minDurationPanel');
        var minDurationInput = document.getElementById('minDurationMinutes');
        var bufferToggle = document.getElementById('bufferToggle');
        var bufferPanel = document.getElementById('bufferPanel');
        var bufferBeforeInput = document.getElementById('bufferBefore');
        var bufferAfterInput = document.getElementById('bufferAfter');
        var dateOnlyToggle = document.getElementById('dateOnlyToggle');
        var dateOnlyHint = document.getElementById('dateOnlyHint');
        var timelineHint = document.getElementById('timelineHint');
        var manualLabel = document.getElementById('manualLabel');
        var manualFormatHint = document.getElementById('manualFormatHint');
        var timezoneInput = document.getElementById('eventTimezone');
        var timezoneNote = document.getElementById('timezoneNote');
        var timeOptionRows = Array.prototype.slice.call(document.querySelectorAll('[data-time-option]'));
        var slots = [];
        var today = new Date();
        var viewDate = new Date(today.getFullYear(), today.getMonth(), 1);
        var activeDate = null;
        var activeDatePulse = null;
        var dragStart = null;
        var dragEnd = null;
        var dragging = false;
        var resizeSlot = null;
        var suppressTimeClickUntil = 0;
        var activeTimelinePointerId = null;
        var hoverIndex = null;
        var hoverX = null;
        var showTimeLens = false;
        var fullTimelineRange = false;
        var labelStep = labelStepForWidth(timeline ? timeline.clientWidth : window.innerWidth);
        var frameStart = CREATE_STANDARD_START_UNITS;
        var frameUnits = CREATE_STANDARD_UNITS;

        if (timezoneInput && !timezoneInput.value) timezoneInput.value = browserTimezone();
        if (timezoneNote && timezoneInput && timezoneInput.value) {
            timezoneNote.textContent = String(timezoneNote.dataset.template || '').replace('%s', timezoneInput.value);
            timezoneNote.hidden = false;
        }

        function titleIsReady() {
            return !!(titleInput && titleInput.value.trim());
        }

        function setCreateStepState() {
            var ready = titleIsReady();
            if (slotSection) {
                slotSection.classList.toggle('is-active', ready);
                slotSection.setAttribute('aria-disabled', ready ? 'false' : 'true');
            }
            if (submitButton) submitButton.disabled = !ready;
        }

        function setDescriptionState() {
            var enabled = !!(descriptionToggle && descriptionToggle.checked);
            if (descriptionPanel) descriptionPanel.hidden = !enabled;
            if (descriptionInput) {
                descriptionInput.disabled = !enabled;
                if (!enabled) descriptionInput.value = '';
            }
        }

        function dateOnlyMode() {
            return !!(dateOnlyToggle && dateOnlyToggle.checked);
        }

        // Minimum time and buffers only make sense for time ranges, so they are hidden for date-only events.
        function setTimeOptionState() {
            var dateOnly = dateOnlyMode();
            timeOptionRows.forEach(function (row) { row.hidden = dateOnly; });
            var minEnabled = !!(minDurationToggle && minDurationToggle.checked && !dateOnly);
            if (minDurationPanel) minDurationPanel.hidden = !minEnabled;
            if (minDurationInput) minDurationInput.disabled = !minEnabled;
            var bufferEnabled = !!(bufferToggle && bufferToggle.checked && !dateOnly);
            if (bufferPanel) bufferPanel.hidden = !bufferEnabled;
            if (bufferBeforeInput) bufferBeforeInput.disabled = !bufferEnabled;
            if (bufferAfterInput) bufferAfterInput.disabled = !bufferEnabled;
        }

        function setDateOnlyState() {
            var enabled = dateOnlyMode();
            if (dateOnlyHint) dateOnlyHint.hidden = !enabled;
            if (timelineHint) timelineHint.textContent = enabled ? timelineHint.dataset.dateHint : timelineHint.dataset.timeHint;
            if (manualLabel) manualLabel.textContent = enabled ? manualLabel.dataset.dateLabel : manualLabel.dataset.timeLabel;
            if (manualFormatHint) manualFormatHint.textContent = enabled ? manualFormatHint.dataset.dateHint : manualFormatHint.dataset.timeHint;
            if (manualSlots) {
                manualSlots.placeholder = enabled ? '2026-07-01\n2026-07-02' : '2026-07-01 9:00-10:00\n2026-07-02 13:00-14:00';
            }
            if (timelineWrap && enabled) timelineWrap.hidden = true;
            if (enabled) activeDate = null;
            setTimeOptionState();
            setManualMessage('');
            renderAll();
        }

        function minDurationUnits() {
            if (dateOnlyMode() || !minDurationToggle || !minDurationToggle.checked || !minDurationInput) return 0;
            var minutes = Number(minDurationInput.value);
            if (!Number.isInteger(minutes) || minutes < SLOT_MINUTES || minutes > DAY_MINUTES || minutes % SLOT_MINUTES !== 0) return null;
            return minutes / SLOT_MINUTES;
        }

        function bufferMinutes() {
            if (dateOnlyMode() || !bufferToggle || !bufferToggle.checked) return { before: 0, after: 0 };
            return {
                before: Number(bufferBeforeInput ? bufferBeforeInput.value : 0) || 0,
                after: Number(bufferAfterInput ? bufferAfterInput.value : 0) || 0
            };
        }

        function ensureOption(select, minutes) {
            if (!select) return;
            var value = String(minutes);
            var exists = Array.prototype.some.call(select.options, function (option) { return option.value === value; });
            if (!exists) {
                var option = document.createElement('option');
                option.value = value;
                option.textContent = tr('common.minutes', minutes);
                select.appendChild(option);
            }
            select.value = value;
        }

        function setManualMessage(message) {
            if (manualMessage) manualMessage.textContent = message || '';
        }

        function setSlotMessage(message, isError) {
            if (!slotMessage) return;
            slotMessage.textContent = message || '';
            slotMessage.classList.toggle('error', !!isError);
        }

        function showCreateError(message) {
            if (!createError) return;
            createError.textContent = message || '';
            createError.hidden = !message;
            if (message) createError.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }

        function isShortSlot(text) {
            var minUnits = minDurationUnits();
            var parsed = parseSlot(text);
            return !!(parsed && minUnits && parsed.end - parsed.start < minUnits);
        }

        function validateManualSlots() {
            var lines = parseLines(manualSlots.value);
            if (minDurationUnits() === null) {
                setManualMessage(tr('error.min_duration_invalid'));
                return null;
            }
            if (dateOnlyMode()) {
                if (lines.some(function (line) { return !parseDateSlot(line); })) {
                    setManualMessage(tr('js.date_required'));
                    return null;
                }
            } else {
                if (lines.some(function (line) { return !parseSlot(line); })) {
                    setManualMessage(tr('js.slot_30_minute_required'));
                    return null;
                }
                if (lines.some(isShortSlot)) {
                    setManualMessage(tr('js.slot_min_duration_required'));
                    return null;
                }
            }
            setManualMessage('');
            return lines;
        }

        function canonicalSlot(raw) {
            var text = normalizeSlotLine(raw);
            if (dateOnlyMode()) return parseDateSlot(text) ? text : null;
            var parsed = parseSlot(text);
            return parsed ? slotText(parsed.date, parsed.start, parsed.end) : null;
        }

        // Adds several slots at once and reports what was skipped instead of interrupting with alerts.
        function addSlots(texts, quiet) {
            var result = { added: 0, short: 0, invalid: 0, full: false };
            var minUnits = minDurationUnits();
            texts.forEach(function (raw) {
                var text = canonicalSlot(raw);
                if (!text || minUnits === null) {
                    result.invalid++;
                    return;
                }
                if (isShortSlot(text)) {
                    result.short++;
                    return;
                }
                if (slots.indexOf(text) >= 0) return;
                if (slots.length >= maxSlots) {
                    result.full = true;
                    return;
                }
                slots.push(text);
                result.added++;
            });
            if (result.added) {
                slots.sort();
                markDirty();
                renderAll();
            }
            if (!quiet) {
                if (result.full) setSlotMessage(tr('js.too_many_slots', maxSlots), true);
                else if (result.short) setSlotMessage(tr('js.slot_min_duration_required'), true);
                else if (result.invalid) setSlotMessage(dateOnlyMode() ? tr('js.date_required') : tr('js.slot_30_minute_required'), true);
                else setSlotMessage('');
            }
            return result;
        }

        function addSlot(text) {
            return addSlots([text]);
        }

        function removeSlot(text) {
            slots = slots.filter(function (s) { return s !== text; });
            setSlotMessage('');
            markDirty();
            renderAll();
        }

        function replaceSlot(oldText, newText) {
            slots = slots.filter(function (s) { return s !== oldText && s !== newText; });
            slots.push(newText);
            slots.sort();
            markDirty();
            renderAll();
        }

        function visualToAbs(index) {
            return frameStart + index;
        }

        function absToVisual(index) {
            return index - frameStart;
        }

        function frameHourCount() {
            return frameUnits / UNITS_PER_HOUR;
        }

        function visualHourLabel(hourIndex) {
            if (hourIndex % labelStep !== 0) return '';
            return pad(frameStart / UNITS_PER_HOUR + hourIndex);
        }

        function visualParts(absStart, absEnd) {
            var start = Math.max(frameStart, absStart);
            var end = Math.min(frameStart + frameUnits, absEnd);
            if (end <= start) return [];
            return [{ start: absToVisual(start), end: absToVisual(end) }];
        }

        function selectedAbsRange(visualStart, visualEnd) {
            if (visualEnd <= visualStart) return null;
            return { start: visualToAbs(visualStart), end: visualToAbs(visualEnd - 1) + 1 };
        }

        function resetTimelineHover() {
            hoverIndex = null;
            hoverX = null;
            showTimeLens = false;
        }

        function setTimelineFrame() {
            frameStart = fullTimelineRange ? 0 : CREATE_STANDARD_START_UNITS;
            frameUnits = fullTimelineRange ? DAY_UNITS : CREATE_STANDARD_UNITS;
        }

        function setTimelineRangeToggleState() {
            if (!timelineRangeToggle) return;
            timelineRangeToggle.textContent = fullTimelineRange ? timelineRangeToggle.dataset.standardLabel : timelineRangeToggle.dataset.fullLabel;
            timelineRangeToggle.setAttribute('aria-pressed', fullTimelineRange ? 'true' : 'false');
        }

        function supportsTimeLens(e) {
            return !e.pointerType || e.pointerType === 'mouse' || e.pointerType === 'pen';
        }

        function updateTimeLensPointer(e) {
            var rect = timeline.getBoundingClientRect();
            hoverX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
        }

        function renderTimeLens(track) {
            if (!showTimeLens || hoverIndex === null || dateOnlyMode()) return;

            var lens = document.createElement('div');
            lens.className = 'time-lens';
            if (hoverX !== null) {
                var trackWidth = track.clientWidth || 0;
                var lensWidth = Math.min(132, Math.max(0, trackWidth - 12));
                var left = Math.max(6, Math.min(trackWidth - lensWidth - 6, hoverX - lensWidth / 2));
                lens.style.left = left + 'px';
            }

            var heading = document.createElement('div');
            heading.className = 'time-lens-heading';
            heading.textContent = timeText(visualToAbs(hoverIndex));
            lens.appendChild(heading);

            if (dragging && dragStart !== null && dragEnd !== null) {
                var visualStart = Math.min(dragStart, dragEnd);
                var visualEnd = Math.max(dragStart, dragEnd) + 1;
                var absRange = selectedAbsRange(visualStart, visualEnd);
                if (absRange) {
                    var range = document.createElement('div');
                    range.className = 'time-lens-range';
                    range.textContent = timeText(absRange.start) + '-' + timeText(absRange.end);
                    lens.appendChild(range);
                }
            }

            track.appendChild(lens);
        }

        function appendTimeBlock(track, className, label, absStart, absEnd, onClick, resizeData) {
            visualParts(absStart, absEnd).forEach(function (part) {
                if (part.end <= part.start) return;
                var block = document.createElement(onClick ? 'button' : 'div');
                if (onClick) block.type = 'button';
                block.className = className;
                block.style.left = (part.start / frameUnits * 100) + '%';
                block.style.width = ((part.end - part.start) / frameUnits * 100) + '%';
                if (resizeData) {
                    var left = document.createElement('span');
                    left.className = 'time-handle left';
                    left.setAttribute('aria-label', tr('js.change_start'));
                    left.appendChild(icon('nav-arrow-left'));
                    var text = document.createElement('span');
                    text.className = 'time-text';
                    text.textContent = label;
                    var right = document.createElement('span');
                    right.className = 'time-handle right';
                    right.setAttribute('aria-label', tr('js.change_end'));
                    right.appendChild(icon('nav-arrow-right'));
                    block.appendChild(left);
                    block.appendChild(text);
                    block.appendChild(right);
                    block.setAttribute('aria-label', label);
                    left.addEventListener('pointerdown', function (e) {
                        e.preventDefault();
                        e.stopPropagation();
                        timeline.setPointerCapture(e.pointerId);
                        suppressTimeClickUntil = 0;
                        resizeSlot = Object.assign({ edge: 'start' }, resizeData);
                    });
                    right.addEventListener('pointerdown', function (e) {
                        e.preventDefault();
                        e.stopPropagation();
                        timeline.setPointerCapture(e.pointerId);
                        suppressTimeClickUntil = 0;
                        resizeSlot = Object.assign({ edge: 'end' }, resizeData);
                    });
                } else {
                    block.textContent = label;
                }
                if (onClick) {
                    block.addEventListener('pointerdown', function (e) {
                        e.stopPropagation();
                    });
                    block.addEventListener('click', onClick);
                }
                track.appendChild(block);
            });
        }

        function rangesFor(date) {
            if (dateOnlyMode()) return [];
            return slots.map(parseSlot).filter(function (s) { return s && s.date === date; });
        }

        function hasDate(date) {
            return slots.some(function (text) {
                if (dateOnlyMode()) return text === date;
                var parsed = parseSlot(text);
                return parsed && parsed.date === date;
            });
        }

        function renderCalendar() {
            var year = viewDate.getFullYear();
            var month = viewDate.getMonth();
            monthLabel.textContent = monthLabelText(viewDate, year, month);
            calendar.innerHTML = '';

            weekdays.forEach(function (day) {
                var el = document.createElement('div');
                el.className = 'cal-week';
                el.textContent = day;
                calendar.appendChild(el);
            });

            var first = new Date(year, month, 1);
            var last = new Date(year, month + 1, 0);
            for (var i = 0; i < first.getDay(); i++) {
                calendar.appendChild(document.createElement('div')).className = 'cal-empty';
            }
            for (var d = 1; d <= last.getDate(); d++) {
                var date = new Date(year, month, d);
                var dateText = ymd(date);
                var button = document.createElement('button');
                button.type = 'button';
                button.className = 'cal-day';
                if (dateText === ymd(today)) button.classList.add('today');
                if (date < new Date(today.getFullYear(), today.getMonth(), today.getDate())) button.classList.add('past');
                var selected = hasDate(dateText);
                if (selected) button.classList.add('selected');
                if (dateText === activeDate) button.classList.add('active');
                if (dateText === activeDatePulse) button.classList.add('just-selected');
                button.textContent = d;
                button.setAttribute('aria-label', dateLabel(dateText));
                button.setAttribute('aria-pressed', selected ? 'true' : 'false');
                button.addEventListener('click', function (value) {
                    return function () {
                        if (dateOnlyMode()) {
                            if (slots.indexOf(value) >= 0) removeSlot(value);
                            else addSlot(value);
                            return;
                        }
                        openTimeline(value);
                    };
                }(dateText));
                calendar.appendChild(button);
            }
        }

        function renderSelected() {
            slotsInput.value = slots.join('\n');
            if (selectedCount) selectedCount.textContent = tr('js.selected_count', slots.length);
            selectedSlots.innerHTML = '';
            if (!slots.length) {
                var empty = document.createElement('p');
                empty.className = 'muted';
                empty.textContent = tr('js.no_slots');
                selectedSlots.appendChild(empty);
                return;
            }
            slots.forEach(function (text) {
                var chip = document.createElement('button');
                chip.type = 'button';
                chip.className = 'slot-chip' + (isShortSlot(text) ? ' is-invalid' : '');
                chip.setAttribute('aria-label', tr('js.remove_slot', slotLabel(text)));
                var label = document.createElement('span');
                label.textContent = slotLabel(text);
                chip.appendChild(label);
                chip.appendChild(icon('xmark'));
                chip.addEventListener('click', function () { removeSlot(text); });
                selectedSlots.appendChild(chip);
            });
        }

        function renderTimeline() {
            if (!activeDate) return;
            timelineTitle.textContent = dateLabel(activeDate);
            timeline.innerHTML = '';

            var track = document.createElement('div');
            track.className = 'time-track';
            timeline.appendChild(track);

            var labelRow = document.createElement('div');
            labelRow.className = 'time-label-row';
            var hourCount = frameHourCount();
            labelRow.style.gridTemplateColumns = 'repeat(' + hourCount + ', minmax(0, 1fr))';
            track.appendChild(labelRow);
            for (var h = 0; h < hourCount; h++) {
                var label = document.createElement('div');
                label.className = 'time-label';
                label.textContent = visualHourLabel(h);
                labelRow.appendChild(label);
            }

            // The pointer grid is mouse/touch only; keyboard and assistive tech use the time inputs below it.
            var selectRow = document.createElement('div');
            selectRow.className = 'time-select-row';
            selectRow.setAttribute('aria-hidden', 'true');
            selectRow.style.gridTemplateColumns = 'repeat(' + frameUnits + ', minmax(0, 1fr))';
            track.appendChild(selectRow);
            for (var i = 0; i < frameUnits; i++) {
                var cell = document.createElement('button');
                cell.type = 'button';
                cell.tabIndex = -1;
                cell.className = 'time-cell' + tickClass(visualToAbs(i) + 1);
                cell.dataset.index = String(i);
                if (showTimeLens && hoverIndex === i) cell.classList.add('is-hovered');
                selectRow.appendChild(cell);
            }

            rangesFor(activeDate).forEach(function (range) {
                appendTimeBlock(track, 'time-block', timeText(range.start) + '-' + timeText(range.end), range.start, range.end, function (e) {
                    if (e.target.closest('.time-handle') || e.timeStamp < suppressTimeClickUntil) {
                        return;
                    }
                    e.stopPropagation();
                    removeSlot(slotText(activeDate, range.start, range.end));
                }, {
                    date: activeDate,
                    original: slotText(activeDate, range.start, range.end),
                    start: range.start,
                    end: range.end
                });
            });

            if (dragging && dragStart !== null && dragEnd !== null) {
                var start = Math.min(dragStart, dragEnd);
                var end = Math.max(dragStart, dragEnd) + 1;
                var absRange = selectedAbsRange(start, end);
                if (absRange) {
                    appendTimeBlock(track, 'time-block preview', timeText(absRange.start) + '-' + timeText(absRange.end), absRange.start, absRange.end);
                }
            }

            renderTimeLens(track);
        }

        function openTimeline(dateText) {
            var shouldAnimate = activeDate !== dateText || timelineWrap.hidden;
            if (activeDate !== dateText) {
                resetTimelineHover();
            }
            activeDate = dateText;
            timelineWrap.hidden = false;
            setTimelineRangeToggleState();
            if (shouldAnimate) {
                activeDatePulse = dateText;
                renderCalendar();
                timelineWrap.classList.remove('is-opening');
                window.requestAnimationFrame(function () {
                    timelineWrap.classList.add('is-opening');
                });
                window.setTimeout(function () {
                    if (activeDatePulse === dateText) activeDatePulse = null;
                }, 500);
            }
            renderTimeline();
            timelineWrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }

        function renderAll() {
            renderCalendar();
            renderSelected();
            if (activeDate) renderTimeline();
        }

        function indexFromPointer(e) {
            var selectRow = timeline.querySelector('.time-select-row');
            if (!selectRow) return null;
            var rect = selectRow.getBoundingClientRect();
            var cellWidth = rect.width / frameUnits;
            var index = Math.floor((e.clientX - rect.left) / cellWidth);
            if (index < 0) index = 0;
            if (index > frameUnits - 1) index = frameUnits - 1;
            return index;
        }

        function syncTimeInputs(start, end) {
            if (timelineStartInput) timelineStartInput.value = timeText(Math.min(start, DAY_UNITS - 1));
            if (timelineEndInput && end < DAY_UNITS) timelineEndInput.value = timeText(end);
        }

        function finishDrag(shouldSave) {
            if (!dragging) return;
            dragging = false;
            activeTimelinePointerId = null;
            var visualStart = Math.min(dragStart, dragEnd);
            var visualEnd = Math.max(dragStart, dragEnd) + 1;
            var absRange = selectedAbsRange(visualStart, visualEnd);
            dragStart = null;
            dragEnd = null;
            if (shouldSave && activeDate && absRange && absRange.end > absRange.start) {
                var result = addSlot(slotText(activeDate, absRange.start, absRange.end));
                if (result.added) syncTimeInputs(absRange.start, absRange.end);
            }
            renderTimeline();
        }

        timeline.addEventListener('pointerdown', function (e) {
            var cell = e.target.closest('.time-cell');
            if (!cell || !activeDate) return;
            e.preventDefault();
            dragging = true;
            activeTimelinePointerId = e.pointerId;
            dragStart = Number(cell.dataset.index);
            dragEnd = dragStart;
            hoverIndex = dragStart;
            showTimeLens = supportsTimeLens(e);
            if (showTimeLens) updateTimeLensPointer(e);
            timeline.setPointerCapture(e.pointerId);
            renderTimeline();
        });

        timeline.addEventListener('pointermove', function (e) {
            var hover = indexFromPointer(e);
            var shouldShowLens = supportsTimeLens(e);
            if (shouldShowLens) updateTimeLensPointer(e);
            if (hover !== null && shouldShowLens && (hover !== hoverIndex || !showTimeLens)) {
                hoverIndex = hover;
                showTimeLens = true;
                if (!dragging && !resizeSlot) renderTimeline();
            }
            if (resizeSlot) {
                var resizeIndex = hover;
                if (resizeIndex === null) return;
                var minUnits = Math.max(1, minDurationUnits() || 0);
                var absolute = visualToAbs(resizeIndex);
                var nextStart = resizeSlot.start;
                var nextEnd = resizeSlot.end;
                if (resizeSlot.edge === 'start') {
                    nextStart = Math.max(frameStart, Math.min(absolute, nextEnd - minUnits));
                } else {
                    nextEnd = Math.min(frameStart + frameUnits, Math.max(absolute + 1, nextStart + minUnits));
                }
                if (nextStart === resizeSlot.start && nextEnd === resizeSlot.end) return;
                replaceSlot(resizeSlot.original, slotText(resizeSlot.date, nextStart, nextEnd));
                resizeSlot = {
                    edge: resizeSlot.edge,
                    date: resizeSlot.date,
                    original: slotText(resizeSlot.date, nextStart, nextEnd),
                    start: nextStart,
                    end: nextEnd
                };
                renderTimeline();
                return;
            }
            if (!dragging) return;
            var next = hover;
            if (next !== null && next !== dragEnd) {
                dragEnd = next;
                renderTimeline();
            }
        });
        timeline.addEventListener('pointerup', function (e) {
            if (resizeSlot) {
                syncTimeInputs(resizeSlot.start, resizeSlot.end);
                resizeSlot = null;
                activeTimelinePointerId = null;
                suppressTimeClickUntil = e.timeStamp + 250;
                if (timeline.hasPointerCapture(e.pointerId)) {
                    timeline.releasePointerCapture(e.pointerId);
                }
                return;
            }
            if (activeTimelinePointerId !== null && activeTimelinePointerId !== e.pointerId) return;
            finishDrag(true);
            if (timeline.hasPointerCapture(e.pointerId)) {
                timeline.releasePointerCapture(e.pointerId);
            }
        });
        timeline.addEventListener('pointercancel', function (e) {
            if (activeTimelinePointerId !== null && activeTimelinePointerId !== e.pointerId) return;
            resizeSlot = null;
            activeTimelinePointerId = null;
            suppressTimeClickUntil = 0;
            finishDrag(false);
        });
        timeline.addEventListener('lostpointercapture', function (e) {
            if (activeTimelinePointerId !== null && activeTimelinePointerId !== e.pointerId) return;
            resizeSlot = null;
        });
        document.addEventListener('pointerup', function (e) {
            if (!dragging || activeTimelinePointerId !== e.pointerId) return;
            var pointerId = e.pointerId;
            finishDrag(true);
            if (timeline.hasPointerCapture(pointerId)) {
                timeline.releasePointerCapture(pointerId);
            }
        });
        timeline.addEventListener('pointerleave', function () {
            if (dragging || resizeSlot) return;
            resetTimelineHover();
            renderTimeline();
        });

        document.getElementById('prevMonth').addEventListener('click', function () {
            viewDate.setMonth(viewDate.getMonth() - 1);
            renderCalendar();
        });
        document.getElementById('nextMonth').addEventListener('click', function () {
            viewDate.setMonth(viewDate.getMonth() + 1);
            renderCalendar();
        });
        document.getElementById('closeTimeline').addEventListener('click', function () {
            activeDate = null;
            resetTimelineHover();
            timelineWrap.hidden = true;
            renderCalendar();
        });
        if (timelineRangeToggle) {
            setTimelineRangeToggleState();
            timelineRangeToggle.addEventListener('click', function () {
                fullTimelineRange = !fullTimelineRange;
                dragging = false;
                dragStart = null;
                dragEnd = null;
                resizeSlot = null;
                resetTimelineHover();
                setTimelineFrame();
                setTimelineRangeToggleState();
                if (activeDate) renderTimeline();
            });
        }
        if (timelineAddButton) {
            timelineAddButton.addEventListener('click', function () {
                if (!activeDate) return;
                var start = parseClock(timelineStartInput ? timelineStartInput.value : '');
                var end = parseClock(timelineEndInput ? timelineEndInput.value : '');
                if (start === null || end === null || end <= start || start % SLOT_MINUTES || end % SLOT_MINUTES) {
                    setSlotMessage(tr('js.time_input_invalid'), true);
                    return;
                }
                var result = addSlot(slotText(activeDate, start / SLOT_MINUTES, end / SLOT_MINUTES));
                if (result.added) setSlotMessage(tr('js.slots_added', 1));
            });
        }
        timelineWrap.addEventListener('animationend', function () {
            timelineWrap.classList.remove('is-opening');
        });
        if (manualToggle) {
            manualToggle.addEventListener('click', function () {
                manualPanel.hidden = !manualPanel.hidden;
                manualToggle.setAttribute('aria-expanded', manualPanel.hidden ? 'false' : 'true');
                manualToggle.classList.toggle('active', !manualPanel.hidden);
                if (!manualPanel.hidden && manualSlots) manualSlots.focus();
            });
        }
        document.getElementById('mergeManual').addEventListener('click', function () {
            var lines = validateManualSlots();
            if (lines === null || !lines.length) return;
            var result = addSlots(lines);
            if (result.added) {
                manualSlots.value = '';
                setSlotMessage(tr('js.slots_added', result.added));
            }
        });
        if (manualSlots) {
            manualSlots.addEventListener('input', function () {
                if (manualSlots.value.trim() !== '') validateManualSlots();
                else setManualMessage('');
            });
        }
        if (titleInput) {
            titleInput.addEventListener('input', function () {
                setCreateStepState();
                markDirty();
            });
        }
        if (descriptionToggle) {
            descriptionToggle.addEventListener('change', setDescriptionState);
        }
        function revalidateAfterOptionChange() {
            setTimeOptionState();
            if (manualSlots && manualSlots.value.trim() !== '') validateManualSlots();
            renderSelected();
        }
        if (minDurationToggle) minDurationToggle.addEventListener('change', revalidateAfterOptionChange);
        if (minDurationInput) minDurationInput.addEventListener('input', revalidateAfterOptionChange);
        if (bufferToggle) bufferToggle.addEventListener('change', setTimeOptionState);

        function switchMode(message) {
            activeDate = null;
            resetTimelineHover();
            if (timelineWrap) timelineWrap.hidden = true;
            if (manualSlots) manualSlots.value = '';
            markDirty();
            setDateOnlyState();
            setSlotMessage(message);
        }

        // Switching modes keeps work where it can: time slots become their dates; dates can't become times,
        // so clearing them is confirmed first.
        if (dateOnlyToggle) {
            dateOnlyToggle.addEventListener('change', function () {
                if (dateOnlyToggle.checked) {
                    var hadSlots = slots.length > 0;
                    var dates = [];
                    slots.forEach(function (text) {
                        var parsed = parseSlot(text);
                        if (parsed && dates.indexOf(parsed.date) < 0) dates.push(parsed.date);
                    });
                    slots = dates.sort();
                    switchMode(hadSlots ? tr('js.converted_to_dates') : '');
                    return;
                }
                if (!slots.length) {
                    switchMode('');
                    return;
                }
                dateOnlyToggle.checked = true;
                aiteConfirm({
                    title: tr('js.confirm_clear_dates_title'),
                    message: tr('js.confirm_clear_dates_body', slots.length),
                    okLabel: tr('js.confirm_switch')
                }).then(function (ok) {
                    if (!ok) return;
                    dateOnlyToggle.checked = false;
                    slots = [];
                    switchMode('');
                });
            });
        }

        form.addEventListener('submit', function (e) {
            e.preventDefault();
            showCreateError('');
            if (!titleIsReady()) {
                showCreateError(tr('error.create_required'));
                if (titleInput) titleInput.focus();
                return;
            }
            if (minDurationUnits() === null) {
                showCreateError(tr('error.min_duration_invalid'));
                if (minDurationInput) minDurationInput.focus();
                return;
            }
            var manualLines = validateManualSlots();
            if (manualLines === null) {
                if (manualPanel) manualPanel.hidden = false;
                if (manualSlots) manualSlots.focus();
                return;
            }
            if (manualLines.length) {
                addSlots(manualLines, true);
                manualSlots.value = '';
            }
            if (!dateOnlyMode() && slots.some(isShortSlot)) {
                showCreateError(tr('js.slot_min_duration_required'));
                return;
            }
            if (!slots.length) {
                showCreateError(tr('js.create_slot_required'));
                return;
            }
            slotsInput.value = slots.join('\n');
            submitFormAsJson(form, submitButton, showCreateError);
        });
        if (window.ResizeObserver) {
            var observer = new ResizeObserver(function (entries) {
                var nextStep = labelStepForWidth(entries[0].contentRect.width);
                if (nextStep !== labelStep) {
                    labelStep = nextStep;
                    if (activeDate) renderTimeline();
                }
            });
            observer.observe(timeline);
        } else {
            window.addEventListener('resize', function () {
                var nextStep = labelStepForWidth(timeline.clientWidth);
                if (nextStep !== labelStep) {
                    labelStep = nextStep;
                    if (activeDate) renderTimeline();
                }
            });
        }

        setCreateStepState();
        setDescriptionState();
        setTimeOptionState();
        setDateOnlyState();

        // Values from a create.php?title=...&slots=... link.
        var prefill = window.AITE_CREATE_PREFILL || {};
        if (Array.isArray(prefill.slots) && prefill.slots.length) {
            addSlots(prefill.slots);
            var first = slots.length ? (parseSlot(slots[0]) || parseDateSlot(slots[0])) : null;
            if (first) {
                var parts = first.date.split('-');
                viewDate = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
            }
        }
        if (titleIsReady() || slots.length) unsaved.dirty = true;
        renderAll();

        return {
            isDateOnly: dateOnlyMode,
            addSlots: addSlots,
            hasSlot: function (text) { return slots.indexOf(text) >= 0; },
            maxSlots: maxSlots,
            minDurationMinutes: function () {
                var units = minDurationUnits();
                return units ? units * SLOT_MINUTES : 0;
            },
            setMinDuration: function (minutes) {
                if (!minDurationToggle || !minDurationInput) return;
                minDurationToggle.checked = true;
                minDurationInput.value = String(minutes);
                revalidateAfterOptionChange();
                markDirty();
            },
            buffers: bufferMinutes,
            setBuffers: function (before, after) {
                if (!bufferToggle) return;
                bufferToggle.checked = true;
                ensureOption(bufferBeforeInput, before);
                ensureOption(bufferAfterInput, after);
                setTimeOptionState();
                markDirty();
            },
            timezone: function () { return timezoneInput ? timezoneInput.value : ''; },
            showMessage: setSlotMessage,
            revealSelected: function () {
                if (selectedSlots) selectedSlots.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        };
    }

    // "Find times with AI" on the create page: build a prompt from the organizer's conditions,
    // then turn the AI's free blocks into candidate slots after re-checking them locally.
    function initCreateAi(api) {
        var modal = document.getElementById('createAiModal');
        var openButton = document.getElementById('openCreateAi');
        if (!api || !modal || !openButton) return;

        var fromInput = document.getElementById('caiFrom');
        var toInput = document.getElementById('caiTo');
        var bandStartInput = document.getElementById('caiBandStart');
        var bandEndInput = document.getElementById('caiBandEnd');
        var durationInput = document.getElementById('caiDuration');
        var bufferBeforeInput = document.getElementById('caiBufferBefore');
        var bufferAfterInput = document.getElementById('caiBufferAfter');
        var extraInput = document.getElementById('caiExtra');
        var conditionMessage = document.getElementById('caiConditionMessage');
        var copyButton = document.getElementById('caiCopy');
        var promptArea = document.getElementById('caiPrompt');
        var resultArea = document.getElementById('caiResult');
        var message = document.getElementById('caiMessage');
        var preview = document.getElementById('caiPreview');
        var setMinRow = document.getElementById('caiSetMinRow');
        var setMinInput = document.getElementById('caiSetMin');
        var setMinLabel = document.getElementById('caiSetMinLabel');
        var applyButton = document.getElementById('caiApply');
        var weekdayInputs = Array.prototype.slice.call(modal.querySelectorAll('input[name="caiWeekday"]'));
        var timeOnly = Array.prototype.slice.call(modal.querySelectorAll('[data-cai-time-only]'));
        var candidates = [];
        var parseTimer = null;
        var lastEvaluated = '';

        var tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        var until = new Date(tomorrow.getTime());
        until.setDate(until.getDate() + 13);
        fromInput.value = ymd(tomorrow);
        toInput.value = ymd(until);

        var aiLinks = initAiOpenLinks(modal.querySelector('[data-ai-links]'), function () {
            var c = conditions();
            return c.error ? '' : buildPrompt(c);
        }, function () {
            conditionMessage.textContent = conditions().error;
            fromInput.focus();
        });

        function daysBetween(fromText, toText) {
            var from = dateFromText(fromText);
            var to = dateFromText(toText);
            if (!from || !to) return NaN;
            return Math.round((Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / 86400000);
        }

        function conditions() {
            var dateOnly = api.isDateOnly();
            var c = {
                dateOnly: dateOnly,
                from: fromInput.value,
                to: toInput.value,
                bandStart: parseClock(bandStartInput.value),
                bandEnd: parseClock(bandEndInput.value),
                weekdays: weekdayInputs.filter(function (input) { return input.checked; }).map(function (input) { return Number(input.value); }),
                duration: dateOnly ? 0 : Number(durationInput.value || 0),
                before: dateOnly ? 0 : Number(bufferBeforeInput.value || 0),
                after: dateOnly ? 0 : Number(bufferAfterInput.value || 0),
                extra: extraInput.value.trim().replace(/\s+/g, ' '),
                timezone: api.timezone(),
                error: ''
            };
            var days = daysBetween(c.from, c.to);
            if (!parseDateSlot(c.from) || !parseDateSlot(c.to) || !(days >= 0)) c.error = tr('js.cai_invalid_period');
            else if (days > 92) c.error = tr('js.cai_period_too_long');
            else if (!c.weekdays.length) c.error = tr('js.cai_no_weekday');
            else if (c.bandStart === null || c.bandEnd === null || c.bandEnd <= c.bandStart || c.bandStart % SLOT_MINUTES || c.bandEnd % SLOT_MINUTES) c.error = tr('js.cai_invalid_band');
            else if (!dateOnly && c.duration > c.bandEnd - c.bandStart) c.error = tr('js.cai_duration_too_long');
            return c;
        }

        function buildPrompt(c) {
            var sep = tr('js.weekday_separator');
            var lines = [c.dateOnly ? tr('js.cai_prompt_dates_intro') : tr('js.cai_prompt_intro'), '', tr('js.cai_prompt_conditions')];
            lines.push(tr('js.cai_prompt_period', isoWithWeekday(c.from), isoWithWeekday(c.to)));
            lines.push(tr('js.cai_prompt_weekdays', c.weekdays.slice().sort(function (a, b) { return ((a + 6) % 7) - ((b + 6) % 7); }).map(function (day) { return weekdays[day]; }).join(sep)));
            if (c.dateOnly) {
                lines.push(tr('js.cai_prompt_dates_band', clockText(c.bandStart), clockText(c.bandEnd)));
            } else {
                lines.push(tr('js.cai_prompt_band', clockText(c.bandStart), clockText(c.bandEnd)));
                lines.push(tr('js.cai_prompt_duration', c.duration));
                if (c.before > 0) lines.push(tr('js.cai_prompt_before', c.before, clockText(17 * 60 + c.before)));
                if (c.after > 0) lines.push(tr('js.cai_prompt_after', c.after, clockText(19 * 60 - c.after)));
            }
            if (c.timezone) lines.push(tr('js.cai_prompt_timezone', c.timezone));
            if (c.extra) lines.push(tr('js.cai_prompt_extra', c.extra));
            lines.push('', tr('js.cai_prompt_output'));
            if (c.dateOnly) {
                lines.push(tr('js.cai_prompt_dates_candidates'));
            } else {
                lines.push(tr('js.cai_prompt_candidates'));
                lines.push(tr('js.cai_prompt_busy'));
                lines.push(tr('js.prompt_hhmm'));
            }
            lines.push(tr('js.prompt_json_only'));
            lines.push(tr('js.prompt_ascii_quotes'));
            lines.push('', tr('js.cai_prompt_example'));
            var example;
            if (c.dateOnly) {
                example = { candidates: [{ date: c.from }] };
            } else {
                var busyEnd = 12 * 60;
                var freeStart = busyEnd + c.before;
                example = {
                    candidates: [{ date: c.from, start: clockText(freeStart), end: clockText(Math.min(DAY_MINUTES, freeStart + Math.max(c.duration, 60))) }],
                    busy_events: [{ date: c.from, title: tr('js.prompt_busy_title'), start: clockText(busyEnd - 60), end: clockText(busyEnd) }]
                };
            }
            lines.push(JSON.stringify(example));
            return lines.join('\n');
        }

        function refresh() {
            var c = conditions();
            timeOnly.forEach(function (el) { el.hidden = c.dateOnly; });
            conditionMessage.textContent = c.error;
            copyButton.disabled = !!c.error;
            promptArea.value = c.error ? '' : buildPrompt(c);
            aiLinks.update(promptArea.value);
            if (setMinRow) {
                var showSetMin = !c.dateOnly && !c.error && c.duration > 0 && api.minDurationMinutes() !== c.duration;
                setMinRow.hidden = !showSetMin;
                if (setMinLabel) setMinLabel.textContent = tr('js.cai_set_min', c.duration);
            }
            if (resultArea.value.trim()) evaluate(false);
        }

        function inPeriod(date, c) {
            return date >= c.from && date <= c.to;
        }

        function weekdayAllowed(date, c) {
            var d = dateFromText(date);
            return !!d && c.weekdays.indexOf(d.getDay()) >= 0;
        }

        function computeCandidates(parsed, c) {
            var rawCandidates = Array.isArray(parsed) ? parsed : pickArray(parsed, ['candidates', 'slots', 'free', 'available', 'free_slots']);
            var rawBusy = Array.isArray(parsed) ? [] : pickArray(parsed, ['busy_events', 'busy', 'events']);
            var stats = { outside: 0, adjusted: 0, short: 0, invalid: 0 };
            var busyByDate = {};
            rawBusy.forEach(function (event) {
                if (!event || typeof event !== 'object') return;
                var start = parseDateTimeish(eventStart(event));
                var end = parseDateTimeish(eventEnd(event));
                var date = normalizeDateText(event.date || event.day || start.date || '');
                if (!date || start.minutes === null || end.minutes === null || end.minutes <= start.minutes) return;
                (busyByDate[date] = busyByDate[date] || []).push({ start: start.minutes, end: end.minutes });
            });

            var byDate = {};
            rawCandidates.forEach(function (item) {
                var date = null;
                var start = null;
                var end = null;
                if (typeof item === 'string') {
                    var text = normalizeSlotLine(item);
                    var slot = parseSlot(text);
                    date = slot ? slot.date : normalizeDateText(text);
                    if (slot) {
                        start = slot.start * SLOT_MINUTES;
                        end = slot.end * SLOT_MINUTES;
                    } else {
                        var loose = text.match(/^\d{4}-\d{2}-\d{2} (\d{1,2}:\d{2})-(\d{1,2}:\d{2})$/);
                        if (loose) {
                            start = parseClock(loose[1]);
                            end = parseClock(loose[2]);
                        }
                    }
                } else if (item && typeof item === 'object') {
                    var s = parseDateTimeish(item.start || item.from || item.start_time || item.startTime);
                    var e = parseDateTimeish(item.end || item.to || item.end_time || item.endTime);
                    date = normalizeDateText(item.date || item.day || s.date || '');
                    start = s.minutes;
                    end = e.minutes;
                }
                if (!date) {
                    stats.invalid++;
                    return;
                }
                if (!inPeriod(date, c) || !weekdayAllowed(date, c)) {
                    stats.outside++;
                    return;
                }
                if (c.dateOnly) {
                    byDate[date] = true;
                    return;
                }
                if (start === null || end === null || end <= start) {
                    stats.invalid++;
                    return;
                }
                (byDate[date] = byDate[date] || []).push({ start: start, end: end });
            });

            var items = [];
            Object.keys(byDate).sort().forEach(function (date) {
                if (c.dateOnly) {
                    items.push({ text: date, label: dateLabel(date), adjusted: false });
                    return;
                }
                var original = mergeIntervals(byDate[date]);
                var clipped = clipIntervals(original, c.bandStart, c.bandEnd);
                if (!clipped.length) {
                    stats.outside += original.length;
                    return;
                }
                // A busy event blocks [start - buffer after, end + buffer before) for the new meeting.
                var blocks = (busyByDate[date] || []).map(function (busy) {
                    return { start: busy.start - c.after, end: busy.end + c.before };
                });
                var free = subtractIntervals(clipped, blocks).map(snapInterval).filter(Boolean);
                var changed = !sameIntervals(free, clipped);
                if (changed) stats.adjusted++;
                free.forEach(function (range) {
                    if (range.end - range.start < c.duration) {
                        stats.short++;
                        return;
                    }
                    var text = slotText(date, range.start / SLOT_MINUTES, range.end / SLOT_MINUTES);
                    items.push({ text: text, label: slotLabel(text), adjusted: changed });
                });
            });
            items.forEach(function (item) { item.exists = api.hasSlot(item.text); });
            return { items: items, stats: stats };
        }

        function badge(text, className) {
            var el = document.createElement('span');
            el.className = 'mini-badge ' + className;
            el.textContent = text;
            return el;
        }

        function renderPreview(items) {
            candidates = items;
            preview.innerHTML = '';
            preview.hidden = !items.length;
            if (!items.length) {
                updateApplyState();
                return;
            }
            var list = document.createElement('ul');
            list.className = 'ai-preview-list';
            items.forEach(function (item, index) {
                var li = document.createElement('li');
                var label = document.createElement('label');
                label.className = 'ai-preview-item' + (item.exists ? ' is-existing' : '');
                var checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.checked = !item.exists;
                checkbox.disabled = item.exists;
                checkbox.dataset.index = String(index);
                checkbox.addEventListener('change', updateApplyState);
                var text = document.createElement('span');
                text.className = 'ai-preview-label';
                text.textContent = item.label;
                label.appendChild(checkbox);
                label.appendChild(text);
                if (item.adjusted) label.appendChild(badge(tr('js.cai_badge_adjusted'), 'is-adjusted'));
                if (item.exists) label.appendChild(badge(tr('js.cai_badge_exists'), 'is-existing'));
                li.appendChild(label);
                list.appendChild(li);
            });
            preview.appendChild(list);
            updateApplyState();
        }

        function selectedCandidates() {
            return Array.prototype.slice.call(preview.querySelectorAll('input[type="checkbox"]')).filter(function (input) {
                return input.checked && !input.disabled;
            }).map(function (input) {
                return candidates[Number(input.dataset.index)];
            }).filter(Boolean);
        }

        function updateApplyState() {
            var count = selectedCandidates().length;
            applyButton.disabled = count === 0;
            applyButton.textContent = count ? tr('js.cai_apply_count', count) : tr('cai.apply');
        }

        function setMessage(text, isError) {
            message.textContent = text || '';
            message.classList.toggle('error', !!isError);
        }

        function evaluate(showErrors) {
            var text = resultArea.value.trim();
            if (!text) {
                setMessage('');
                renderPreview([]);
                return;
            }
            var c = conditions();
            if (c.error) {
                setMessage(c.error, true);
                renderPreview([]);
                return;
            }
            var parsed;
            try {
                parsed = parseAiJson(text);
            } catch (e) {
                renderPreview([]);
                if (showErrors) setMessage(tr('js.check_json', e.message), true);
                else setMessage('');
                return;
            }
            var key = text + '\n' + promptArea.value + '\n' + api.minDurationMinutes();
            if (key === lastEvaluated && candidates.length) return;
            lastEvaluated = key;
            var result = computeCandidates(parsed, c);
            renderPreview(result.items);
            var notes = [];
            notes.push(result.items.length ? tr('js.cai_found', result.items.length) : tr('js.cai_none'));
            if (result.stats.outside) notes.push(tr('js.cai_outside', result.stats.outside));
            if (result.stats.adjusted) notes.push(tr('js.cai_adjusted', result.stats.adjusted));
            if (result.stats.short) notes.push(tr('js.cai_too_short', result.stats.short));
            setMessage(notes.join(' '), !result.items.length);
        }

        [fromInput, toInput, bandStartInput, bandEndInput, durationInput, bufferBeforeInput, bufferAfterInput, extraInput].forEach(function (input) {
            input.addEventListener('input', refresh);
            input.addEventListener('change', refresh);
        });
        weekdayInputs.forEach(function (input) { input.addEventListener('change', refresh); });

        resultArea.addEventListener('input', function () {
            window.clearTimeout(parseTimer);
            parseTimer = window.setTimeout(function () { evaluate(false); }, 300);
        });
        resultArea.addEventListener('blur', function () { evaluate(true); });

        copyButton.addEventListener('click', function () {
            var c = conditions();
            if (c.error) {
                conditionMessage.textContent = c.error;
                return;
            }
            var prompt = buildPrompt(c);
            promptArea.value = prompt;
            copyText(prompt).then(function () {
                flashButton(copyButton, tr('js.copied_to_clipboard'));
            }).catch(function () {
                var details = promptArea.closest('details');
                if (details) details.open = true;
                promptArea.focus();
                promptArea.select();
            });
        });

        var dialog = setupDialog(modal, {
            onOpen: function () {
                lastEvaluated = '';
                var buffers = api.buffers();
                if (buffers.before || buffers.after) {
                    bufferBeforeInput.value = String(buffers.before);
                    bufferAfterInput.value = String(buffers.after);
                }
                refresh();
            },
            initialFocus: function () { return fromInput; }
        });

        applyButton.addEventListener('click', function () {
            var chosen = selectedCandidates();
            if (!chosen.length) return;
            var c = conditions();
            if (!c.dateOnly && setMinRow && !setMinRow.hidden && setMinInput.checked) api.setMinDuration(c.duration);
            if (!c.dateOnly && (c.before || c.after)) api.setBuffers(c.before, c.after);
            var result = api.addSlots(chosen.map(function (item) { return item.text; }), true);
            dialog.close();
            resultArea.value = '';
            lastEvaluated = '';
            setMessage('');
            renderPreview([]);
            api.showMessage(tr('js.slots_added', result.added) + (result.full ? ' ' + tr('js.too_many_slots', api.maxSlots) : ''), result.full);
            api.revealSelected();
        });

        openButton.addEventListener('click', function () { dialog.open(openButton); });
    }

    var responseAvailability = null;
    var responseDates = null;

    function initAvailabilityResponse() {
        var form = document.getElementById('responseForm');
        var hidden = document.getElementById('availabilityInput');
        if (!form || !hidden) return;
        if (window.AITE_RESPONSE_CONFIG && window.AITE_RESPONSE_CONFIG.dateOnly) return;

        var cards = Array.prototype.slice.call(document.querySelectorAll('.availability-card'));
        var viewToggle = document.getElementById('toggleRangeView');
        var minDurationModal = document.getElementById('minDurationModal');
        var closeMinDurationModalButton = document.getElementById('closeMinDurationModal');
        var selections = {};
        var busyEvents = {};
        var drag = null;
        var resize = null;
        var activeDragPointerId = null;
        var hover = null;
        var rangeOnlyView = true;
        var frameStart = FRAME_START_UNITS;
        var frameUnits = DAY_UNITS;
        var frameStartMinutes = FRAME_START_MINUTES;
        var frameMinutes = DAY_MINUTES;
        var labelSteps = {};
        var responseConfig = window.AITE_RESPONSE_CONFIG || {};
        var minDurationUnits = Math.max(0, Number(responseConfig.minDurationUnits || 0));
        var minDurationMinutes = Math.max(0, Number(responseConfig.minDurationMinutes || minDurationUnits * SLOT_MINUTES));
        var minDurationDialog = minDurationModal ? setupDialog(minDurationModal, {
            initialFocus: function () { return closeMinDurationModalButton; }
        }) : null;

        function setEditMessage(text) {
            var message = document.getElementById('editMessage');
            if (message) message.textContent = text || '';
        }

        function showMinDurationWarning() {
            setEditMessage(tr('js.min_duration_required', minDurationMinutes));
            if (minDurationDialog) minDurationDialog.open();
        }

        if (closeMinDurationModalButton && minDurationDialog) {
            closeMinDurationModalButton.addEventListener('click', minDurationDialog.close);
        }

        // "Enter times" lets keyboard, touch and assistive-technology users add an exact range.
        function buildTimeInput(card, info) {
            var actions = card.querySelector('.availability-card-actions');
            var track = card.querySelector('.availability-track');
            if (!actions || !track) return;
            var toggle = document.createElement('button');
            toggle.type = 'button';
            toggle.className = 'button secondary small time-input-toggle';
            toggle.textContent = tr('js.time_input');
            toggle.setAttribute('aria-expanded', 'false');
            var row = document.createElement('div');
            row.className = 'range-input-row';
            row.hidden = true;
            row.id = 'rangeInput_' + info.slotId;
            row.setAttribute('role', 'group');
            row.setAttribute('aria-label', tr('js.time_input_aria'));
            toggle.setAttribute('aria-controls', row.id);
            actions.insertBefore(toggle, actions.querySelector('.clear-range'));

            function makeSelect(labelText, from, to, selected) {
                var label = document.createElement('label');
                var span = document.createElement('span');
                span.textContent = labelText;
                var select = document.createElement('select');
                for (var unit = from; unit <= to; unit++) {
                    var option = document.createElement('option');
                    option.value = String(unit);
                    option.textContent = timeText(unit);
                    if (unit === selected) option.selected = true;
                    select.appendChild(option);
                }
                label.appendChild(span);
                label.appendChild(select);
                return { label: label, select: select };
            }

            var defaultUnits = Math.max(minDurationUnits, UNITS_PER_HOUR);
            var startField = makeSelect(tr('js.time_input_start'), info.start, info.end - 1, info.start);
            var endField = makeSelect(tr('js.time_input_end'), info.start + 1, info.end, Math.min(info.end, info.start + defaultUnits));
            var add = document.createElement('button');
            add.type = 'button';
            add.className = 'button small';
            add.textContent = tr('js.time_input_add');
            add.addEventListener('click', function () {
                var start = Number(startField.select.value);
                var end = Number(endField.select.value);
                if (end <= start) {
                    setEditMessage(tr('js.time_input_invalid'));
                    return;
                }
                addRange(info.slotId, start - info.start, end - info.start, true);
            });
            row.appendChild(startField.label);
            row.appendChild(endField.label);
            row.appendChild(add);
            card.insertBefore(row, track);
            toggle.addEventListener('click', function () {
                row.hidden = !row.hidden;
                toggle.setAttribute('aria-expanded', row.hidden ? 'false' : 'true');
                toggle.classList.toggle('active', !row.hidden);
                if (!row.hidden) startField.select.focus();
            });
        }

        cards.forEach(function (card) {
            var slotId = card.dataset.slotId;
            if (slotId) {
                selections[slotId] = [];
                busyEvents[slotId] = [];
            }
            var info = cardInfo(card);
            if (info) buildTimeInput(card, info);
            var selectAllButton = card.querySelector('.select-all-range');
            if (selectAllButton) {
                selectAllButton.addEventListener('click', function () {
                    var current = cardInfo(card);
                    if (!current) return;
                    drag = null;
                    resize = null;
                    activeDragPointerId = null;
                    addRange(current.slotId, 0, current.units);
                });
            }
            var clearButton = card.querySelector('.clear-range');
            if (clearButton) {
                clearButton.addEventListener('click', function () {
                    var current = cardInfo(card);
                    if (!current) return;
                    drag = null;
                    resize = null;
                    activeDragPointerId = null;
                    selections[current.slotId] = [];
                    setEditMessage('');
                    markDirty();
                    renderCard(card);
                    updateHidden();
                });
            }
        });

        function cardInfo(card) {
            var start = Number(card.dataset.start);
            var end = Number(card.dataset.end);
            if (!card.dataset.slotId || card.dataset.start === '' || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
                return null;
            }
            return { slotId: card.dataset.slotId, start: start, end: end, units: end - start };
        }

        function pointerIndex(track, e, units) {
            var rect = track.getBoundingClientRect();
            var width = rect.width / units;
            var index = Math.floor((e.clientX - rect.left) / width);
            if (index < 0) index = 0;
            if (index >= units) index = units - 1;
            return index;
        }

        function supportsAvailabilityLens(e) {
            return !e.pointerType || e.pointerType === 'mouse' || e.pointerType === 'pen';
        }

        function resetAvailabilityHover(card) {
            var current = hover;
            hover = null;
            if (card) renderCard(card);
            else if (current && current.card) renderCard(current.card);
        }

        function visualToAbs(index) {
            return (index + frameStart) % frameUnits;
        }

        function absToVisual(index) {
            return (index - frameStart + frameUnits) % frameUnits;
        }

        function displayUnits(info) {
            return rangeOnlyView ? info.units : frameUnits;
        }

        function displayMinuteUnits(info) {
            return rangeOnlyView ? info.units * SLOT_MINUTES : frameMinutes;
        }

        function visualToAbsForInfo(info, index) {
            return rangeOnlyView ? info.start + index : visualToAbs(index);
        }

        function isAllowedVisual(info, index) {
            if (rangeOnlyView) return index >= 0 && index < info.units;
            var absolute = visualToAbs(index);
            return absolute >= info.start && absolute < info.end;
        }

        function visualHourLabel(index, step) {
            var hour = (6 + index) % 24;
            if (index % step !== 0 && index !== 18) return '';
            if (index === 18) return '24';
            return pad(hour);
        }

        // Labels land on round times (every 15/30/60... minutes) instead of every n-th cell.
        function rangeLabelStep(width, units) {
            var target = width < 430 ? 3 : (width < 680 ? 5 : 8);
            var raw = units * SLOT_MINUTES / target;
            var steps = [10, 15, 30, 60, 120, 180, 240, 360];
            for (var i = 0; i < steps.length; i++) {
                if (steps[i] >= raw) return steps[i];
            }
            return 360;
        }

        function rangeTimeLabel(info, index, stepMinutes) {
            if (index === 0) return timeText(info.start);
            var minute = (info.start + index) * SLOT_MINUTES;
            if (minute % stepMinutes !== 0) return '';
            if (index * SLOT_MINUTES < stepMinutes * 0.75) return '';
            if ((info.units - index) * SLOT_MINUTES < stepMinutes / 3) return '';
            return timeText(info.start + index);
        }

        function visualParts(absStart, absEnd) {
            absStart = Math.max(0, Math.min(frameUnits, absStart));
            absEnd = Math.max(0, Math.min(frameUnits, absEnd));
            if (absEnd <= absStart) return [];
            if (absEnd - absStart >= frameUnits) return [{ start: 0, end: frameUnits }];

            var start = absToVisual(absStart);
            var end = absToVisual(absEnd);
            if (start < end) return [{ start: start, end: end }];
            var parts = [{ start: start, end: frameUnits }];
            if (end > 0) parts.push({ start: 0, end: end });
            return parts;
        }

        function visualPartsForInfo(info, absStart, absEnd) {
            if (!rangeOnlyView) return visualParts(absStart, absEnd);
            absStart = Math.max(info.start, Math.min(info.end, absStart));
            absEnd = Math.max(info.start, Math.min(info.end, absEnd));
            if (absEnd <= absStart) return [];
            return [{ start: absStart - info.start, end: absEnd - info.start }];
        }

        function appendVisualBlock(track, info, className, label, absStart, absEnd, onClick) {
            var units = displayUnits(info);
            visualPartsForInfo(info, absStart, absEnd).forEach(function (part) {
                if (part.end <= part.start) return;
                var block = document.createElement(onClick ? 'button' : 'div');
                if (onClick) block.type = 'button';
                block.className = className;
                block.style.left = (part.start / units * 100) + '%';
                block.style.width = ((part.end - part.start) / units * 100) + '%';
                block.textContent = label;
                if (onClick) {
                    block.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
                    block.addEventListener('click', onClick);
                }
                track.appendChild(block);
            });
        }

        function renderAvailabilityLens(track, info) {
            if (!hover || hover.slotId !== info.slotId) return;
            var lens = document.createElement('div');
            lens.className = 'time-lens availability-lens';
            var units = displayUnits(info);
            var trackWidth = track.clientWidth || 0;
            var lensWidth = Math.min(190, Math.max(0, trackWidth - 12));
            var left = Math.max(6, Math.min(trackWidth - lensWidth - 6, hover.x - lensWidth / 2));
            lens.style.left = left + 'px';

            var heading = document.createElement('div');
            heading.className = 'time-lens-heading';
            heading.textContent = timeText(visualToAbsForInfo(info, hover.index));
            lens.appendChild(heading);

            var hint = document.createElement('div');
            hint.className = 'time-lens-hint';
            hint.textContent = tr('js.select_available_range');
            lens.appendChild(hint);

            if (drag && drag.slotId === info.slotId) {
                var visualStart = Math.min(drag.start, drag.end);
                var visualEnd = Math.max(drag.start, drag.end) + 1;
                var absValues = [];
                for (var v = visualStart; v < visualEnd; v++) {
                    if (isAllowedVisual(info, v)) absValues.push(visualToAbsForInfo(info, v));
                }
                if (absValues.length) {
                    var range = document.createElement('div');
                    range.className = 'time-lens-range';
                    range.textContent = timeText(Math.min.apply(null, absValues)) + '-' + timeText(Math.max.apply(null, absValues) + 1);
                    lens.appendChild(range);
                }
            }

            if (units > 0) track.appendChild(lens);
        }

        function minuteToVisual(minute) {
            return (minute - frameStartMinutes + frameMinutes) % frameMinutes;
        }

        function visualMinuteParts(startMinute, endMinute) {
            startMinute = Math.max(0, Math.min(frameMinutes, startMinute));
            endMinute = Math.max(0, Math.min(frameMinutes, endMinute));
            if (endMinute <= startMinute) return [];
            if (endMinute - startMinute >= frameMinutes) return [{ start: 0, end: frameMinutes }];

            var start = minuteToVisual(startMinute);
            var end = minuteToVisual(endMinute);
            if (start < end) return [{ start: start, end: end }];
            var parts = [{ start: start, end: frameMinutes }];
            if (end > 0) parts.push({ start: 0, end: end });
            return parts;
        }

        function visualMinutePartsForInfo(info, startMinute, endMinute) {
            if (!rangeOnlyView) return visualMinuteParts(startMinute, endMinute);
            var rangeStart = info.start * SLOT_MINUTES;
            var rangeEnd = info.end * SLOT_MINUTES;
            startMinute = Math.max(rangeStart, Math.min(rangeEnd, startMinute));
            endMinute = Math.max(rangeStart, Math.min(rangeEnd, endMinute));
            if (endMinute <= startMinute) return [];
            return [{ start: startMinute - rangeStart, end: endMinute - rangeStart }];
        }

        function appendBusyBlock(track, info, event) {
            var startMinute = parseClock(event.start);
            var endMinute = parseClock(event.end);
            if (startMinute === null || endMinute === null || endMinute <= startMinute) return;
            var units = displayMinuteUnits(info);
            visualMinutePartsForInfo(info, startMinute, endMinute).forEach(function (part) {
                if (part.end <= part.start) return;
                var block = document.createElement('div');
                block.className = 'avail-busy-block';
                block.style.left = (part.start / units * 100) + '%';
                block.style.width = ((part.end - part.start) / units * 100) + '%';
                block.dataset.tooltip = eventTitle(event) + ' ' + event.start + '-' + event.end;
                block.tabIndex = 0;
                block.setAttribute('aria-label', eventTitle(event) + ' ' + event.start + '-' + event.end);
                var label = document.createElement('span');
                label.className = 'busy-label';
                label.textContent = eventTitle(event);
                block.appendChild(label);
                track.appendChild(block);
            });
        }

        function appendRangeBlock(track, info, range, index) {
            var units = displayUnits(info);
            visualPartsForInfo(info, info.start + range.start, info.start + range.end).forEach(function (part) {
                if (part.end <= part.start) return;
                var rangeLabel = timeText(info.start + range.start) + '-' + timeText(info.start + range.end);
                var block = document.createElement('button');
                block.type = 'button';
                block.className = 'avail-block';
                block.dataset.tooltip = rangeLabel;
                block.setAttribute('aria-label', rangeLabel);
                block.style.left = (part.start / units * 100) + '%';
                block.style.width = ((part.end - part.start) / units * 100) + '%';

                var left = document.createElement('span');
                left.className = 'range-handle left';
                left.setAttribute('aria-label', tr('js.change_start'));
                left.appendChild(icon('nav-arrow-left'));

                var text = document.createElement('span');
                text.className = 'range-text';
                text.textContent = rangeLabel;

                var right = document.createElement('span');
                right.className = 'range-handle right';
                right.setAttribute('aria-label', tr('js.change_end'));
                right.appendChild(icon('nav-arrow-right'));

                block.appendChild(left);
                block.appendChild(text);
                block.appendChild(right);

                left.addEventListener('pointerdown', function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    resize = { card: track.closest('.availability-card'), slotId: info.slotId, index: index, edge: 'start' };
                });
                right.addEventListener('pointerdown', function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    resize = { card: track.closest('.availability-card'), slotId: info.slotId, index: index, edge: 'end' };
                });
                block.addEventListener('pointerdown', function (e) {
                    e.stopPropagation();
                });
                block.addEventListener('click', function (e) {
                    if (e.target.closest('.range-handle')) return;
                    e.stopPropagation();
                    removeRange(info.slotId, range.start, range.end);
                });
                track.appendChild(block);
            });
        }

        function mergeRanges(ranges) {
            ranges.sort(function (a, b) { return a.start - b.start; });
            return ranges.reduce(function (merged, range) {
                var last = merged[merged.length - 1];
                if (last && range.start <= last.end) {
                    last.end = Math.max(last.end, range.end);
                } else {
                    merged.push({ start: range.start, end: range.end });
                }
                return merged;
            }, []);
        }

        function addRange(slotId, start, end, warnWhenTooShort) {
            if (end <= start) return;
            if (minDurationUnits > 0 && end - start < minDurationUnits) {
                if (warnWhenTooShort) showMinDurationWarning();
                return;
            }
            setEditMessage('');
            selections[slotId] = mergeRanges((selections[slotId] || []).concat([{ start: start, end: end }]));
            markDirty();
            renderAll();
        }

        function removeRange(slotId, start, end) {
            selections[slotId] = (selections[slotId] || []).filter(function (range) {
                return range.start !== start || range.end !== end;
            });
            markDirty();
            renderAll();
        }

        function setRange(slotId, index, nextRange, shouldMerge) {
            var ranges = (selections[slotId] || []).slice();
            if (!ranges[index] || nextRange.end <= nextRange.start) return;
            ranges[index] = nextRange;
            selections[slotId] = shouldMerge ? mergeRanges(ranges) : ranges;
            markDirty();
            renderAll();
        }

        function updateHidden() {
            var payload = [];
            Object.keys(selections).forEach(function (slotId) {
                selections[slotId].forEach(function (range) {
                    payload.push({ slot_id: slotId, start: range.start, end: range.end });
                });
            });
            hidden.value = JSON.stringify(payload);
        }

        function renderBusyList(card, info) {
            var busyList = card.querySelector('.ai-busy-list');
            if (!busyList) return;

            var events = busyEvents[info.slotId] || [];
            busyList.innerHTML = '';
            busyList.hidden = events.length === 0;
            if (!events.length) return;

            var title = document.createElement('h4');
            title.textContent = tr('js.ai_busy_title');
            busyList.appendChild(title);

            events.forEach(function (event) {
                var row = document.createElement('div');
                row.className = 'ai-busy-item';
                var name = document.createElement('strong');
                name.textContent = eventTitle(event);
                var time = document.createElement('span');
                time.textContent = event.start + '-' + event.end;
                row.appendChild(name);
                row.appendChild(time);
                busyList.appendChild(row);
            });
        }

        function renderCard(card) {
            var info = cardInfo(card);
            var track = card.querySelector('.availability-track');
            if (!info || !track) return;
            var clearButton = card.querySelector('.clear-range');
            if (clearButton) {
                clearButton.disabled = (selections[info.slotId] || []).length === 0;
            }
            card.classList.toggle('has-selection', (selections[info.slotId] || []).length > 0);

            track.innerHTML = '';
            var width = track.clientWidth || window.innerWidth;
            labelSteps[info.slotId] = rangeOnlyView ? rangeLabelStep(width, info.units) : labelStepForWidth(width);
            var units = displayUnits(info);
            var labelRow = document.createElement('div');
            labelRow.className = 'avail-label-row';
            labelRow.setAttribute('aria-hidden', 'true');
            labelRow.style.gridTemplateColumns = 'repeat(' + (rangeOnlyView ? units : 24) + ', minmax(0, 1fr))';
            track.appendChild(labelRow);
            for (var l = 0; l < (rangeOnlyView ? units : 24); l++) {
                var label = document.createElement('div');
                label.className = 'avail-label';
                label.textContent = rangeOnlyView ? rangeTimeLabel(info, l, labelSteps[info.slotId]) : visualHourLabel(l, labelSteps[info.slotId]);
                labelRow.appendChild(label);
            }

            var selectRow = document.createElement('div');
            selectRow.className = 'avail-select-row';
            selectRow.setAttribute('aria-hidden', 'true');
            selectRow.style.gridTemplateColumns = 'repeat(' + units + ', minmax(0, 1fr))';
            track.appendChild(selectRow);
            for (var i = 0; i < units; i++) {
                var cell = document.createElement('button');
                cell.type = 'button';
                cell.tabIndex = -1;
                cell.className = 'avail-cell' + tickClass(visualToAbsForInfo(info, i) + 1);
                cell.dataset.index = String(i);
                if (hover && hover.slotId === info.slotId && hover.index === i) cell.classList.add('is-hovered');
                if (!isAllowedVisual(info, i)) {
                    cell.classList.add('disabled');
                    cell.disabled = true;
                }
                selectRow.appendChild(cell);
            }

            (busyEvents[info.slotId] || []).forEach(function (event) {
                appendBusyBlock(track, info, event);
            });

            (selections[info.slotId] || []).forEach(function (range, index) {
                appendRangeBlock(track, info, range, index);
            });

            if (drag && drag.slotId === info.slotId) {
                var visualStart = Math.min(drag.start, drag.end);
                var visualEnd = Math.max(drag.start, drag.end) + 1;
                var absValues = [];
                for (var v = visualStart; v < visualEnd; v++) {
                    if (isAllowedVisual(info, v)) absValues.push(visualToAbsForInfo(info, v));
                }
                if (absValues.length) {
                    var absStart = Math.min.apply(null, absValues);
                    var absEnd = Math.max.apply(null, absValues) + 1;
                    appendVisualBlock(track, info, 'avail-block preview', timeText(absStart) + '-' + timeText(absEnd), absStart, absEnd);
                }
            }

            renderAvailabilityLens(track, info);
            renderBusyList(card, info);
        }

        function renderAll() {
            cards.forEach(renderCard);
            updateHidden();
        }

        function releaseDragPointer(target, pointerId) {
            if (!target || pointerId === null || pointerId === undefined || !target.hasPointerCapture) return;
            if (target.hasPointerCapture(pointerId)) {
                target.releasePointerCapture(pointerId);
            }
        }

        function cancelDrag() {
            if (!drag) return;
            var current = drag;
            drag = null;
            activeDragPointerId = null;
            renderCard(current.card);
        }

        function finishDrag() {
            if (!drag) return;
            var current = drag;
            drag = null;
            activeDragPointerId = null;
            var info = cardInfo(current.card);
            if (!info) return;
            var visualStart = Math.min(current.start, current.end);
            var visualEnd = Math.max(current.start, current.end) + 1;
            var absValues = [];
            for (var v = visualStart; v < visualEnd; v++) {
                if (isAllowedVisual(info, v)) absValues.push(visualToAbsForInfo(info, v));
            }
            if (!absValues.length) {
                renderCard(current.card);
                return;
            }
            var absStart = Math.min.apply(null, absValues);
            var absEnd = Math.max.apply(null, absValues) + 1;
            addRange(current.slotId, absStart - info.start, absEnd - info.start, true);
            renderCard(current.card);
        }

        cards.forEach(function (card) {
            var info = cardInfo(card);
            var track = card.querySelector('.availability-track');
            if (!info || !track) return;
            if (window.ResizeObserver) {
                var observer = new ResizeObserver(function (entries) {
                    var nextStep = rangeOnlyView ? rangeLabelStep(entries[0].contentRect.width, info.units) : labelStepForWidth(entries[0].contentRect.width);
                    if (nextStep !== labelSteps[info.slotId]) {
                        labelSteps[info.slotId] = nextStep;
                        renderCard(card);
                    }
                });
                observer.observe(track);
            }
            track.addEventListener('pointerdown', function (e) {
                var cell = e.target.closest('.avail-cell');
                if (!cell || cell.disabled) return;
                e.preventDefault();
                if (supportsAvailabilityLens(e)) {
                    var rect = track.getBoundingClientRect();
                    hover = {
                        slotId: info.slotId,
                        card: card,
                        index: Number(cell.dataset.index),
                        x: Math.max(0, Math.min(rect.width, e.clientX - rect.left))
                    };
                }
                if (track.setPointerCapture) {
                    track.setPointerCapture(e.pointerId);
                }
                activeDragPointerId = e.pointerId;
                drag = {
                    slotId: info.slotId,
                    card: card,
                    start: Number(cell.dataset.index),
                    end: Number(cell.dataset.index)
                };
                renderCard(card);
            });
            track.addEventListener('pointerup', function (e) {
                if (!drag || drag.card !== card || activeDragPointerId !== e.pointerId) return;
                finishDrag();
                releaseDragPointer(track, e.pointerId);
            });
            track.addEventListener('pointercancel', function (e) {
                if (activeDragPointerId !== e.pointerId) return;
                releaseDragPointer(track, e.pointerId);
                cancelDrag();
            });
            track.addEventListener('pointermove', function (e) {
                if (!supportsAvailabilityLens(e)) return;
                var selectRow = card.querySelector('.avail-select-row');
                if (!selectRow) return;
                var next = pointerIndex(selectRow, e, displayUnits(info));
                if (!isAllowedVisual(info, next)) {
                    resetAvailabilityHover(card);
                    return;
                }
                var rect = track.getBoundingClientRect();
                var nextHover = {
                    slotId: info.slotId,
                    card: card,
                    index: next,
                    x: Math.max(0, Math.min(rect.width, e.clientX - rect.left))
                };
                var changed = !hover || hover.slotId !== nextHover.slotId || hover.index !== nextHover.index || Math.abs(hover.x - nextHover.x) > 2;
                hover = nextHover;
                if (changed && (!drag || drag.card === card) && (!resize || resize.card === card)) renderCard(card);
            });
            track.addEventListener('pointerleave', function () {
                if (drag && drag.card === card) return;
                if (resize && resize.card === card) return;
                resetAvailabilityHover(card);
            });
        });

        if (!window.ResizeObserver) {
            window.addEventListener('resize', function () {
                cards.forEach(function (card) {
                    var info = cardInfo(card);
                    var track = card.querySelector('.availability-track');
                    if (!info || !track) return;
                    var nextStep = rangeOnlyView ? rangeLabelStep(track.clientWidth, info.units) : labelStepForWidth(track.clientWidth);
                    if (nextStep !== labelSteps[info.slotId]) {
                        labelSteps[info.slotId] = nextStep;
                        renderCard(card);
                    }
                });
            });
        }

        if (viewToggle) {
            viewToggle.textContent = viewToggle.dataset.fullLabel;
            viewToggle.classList.add('active');
            viewToggle.addEventListener('click', function () {
                rangeOnlyView = !rangeOnlyView;
                drag = null;
                resize = null;
                hover = null;
                labelSteps = {};
                viewToggle.textContent = rangeOnlyView ? viewToggle.dataset.fullLabel : viewToggle.dataset.rangeLabel;
                viewToggle.classList.toggle('active', rangeOnlyView);
                renderAll();
            });
        }

        document.addEventListener('pointermove', function (e) {
            if (resize) {
                var resizeInfo = cardInfo(resize.card);
                var resizeTrack = resize.card.querySelector('.avail-select-row');
                var ranges = selections[resize.slotId] || [];
                var current = ranges[resize.index];
                if (!resizeInfo || !resizeTrack || !current) return;
                var visual = pointerIndex(resizeTrack, e, displayUnits(resizeInfo));
                if (!isAllowedVisual(resizeInfo, visual)) return;
                var absolute = visualToAbsForInfo(resizeInfo, visual);
                var next = { start: current.start, end: current.end };
                if (resize.edge === 'start') {
                    next.start = Math.max(0, Math.min(absolute - resizeInfo.start, current.end - 1));
                    if (minDurationUnits > 0) next.start = Math.max(0, Math.min(next.start, current.end - minDurationUnits));
                } else {
                    next.end = Math.min(resizeInfo.units, Math.max(absolute - resizeInfo.start + 1, current.start + 1));
                    if (minDurationUnits > 0) next.end = Math.min(resizeInfo.units, Math.max(next.end, current.start + minDurationUnits));
                }
                if (next.start === current.start && next.end === current.end) return;
                setRange(resize.slotId, resize.index, next, false);
                return;
            }
            if (!drag) return;
            var track = drag.card.querySelector('.avail-select-row');
            var info = cardInfo(drag.card);
            if (!track || !info) return;
            var nextIndex = pointerIndex(track, e, displayUnits(info));
            if (!isAllowedVisual(info, nextIndex)) return;
            if (nextIndex !== drag.end) {
                drag.end = nextIndex;
                renderCard(drag.card);
            }
        });

        document.addEventListener('pointerup', function () {
            if (resize) {
                var resizeSlotId = resize.slotId;
                resize = null;
                selections[resizeSlotId] = mergeRanges(selections[resizeSlotId] || []);
                renderAll();
                return;
            }
            finishDrag();
        });

        document.addEventListener('pointercancel', function () {
            if (resize) {
                resize = null;
                renderAll();
                return;
            }
            cancelDrag();
        });

        function findCard(slotId) {
            return cards.find(function (candidate) { return candidate.dataset.slotId === slotId; }) || null;
        }

        function cardDate(card) {
            var parsed = parseSlot(card.dataset.slotText || '');
            return parsed ? parsed.date : null;
        }

        // An answer names its candidate by slot_id, or by date (then it covers every candidate that day).
        function cardsForItem(item) {
            var slotId = String(item.slot_id || item.id || item.slotId || '');
            var card = slotId ? findCard(slotId) : null;
            if (card && cardInfo(card)) return [card];
            var date = answerItemDate(item);
            if (!date) return [];
            return cards.filter(function (candidate) { return cardInfo(candidate) && cardDate(candidate) === date; });
        }

        // Works out what an AI answer would change without touching the page yet. OK ranges are
        // trimmed by the busy events (widened by the buffers), so the AI's arithmetic is not trusted blindly.
        function previewAvailability(items, buffers) {
            var acc = {};
            var order = [];
            var stats = { slots: 0, ranges: 0, busy: 0, adjusted: 0, short: 0, unknown: 0 };
            var margin = Math.max(buffers.before, buffers.after);
            items.forEach(function (item) {
                if (!item || typeof item !== 'object') return;
                var targets = cardsForItem(item);
                if (!targets.length) {
                    stats.unknown++;
                    return;
                }
                var rawRanges = answerItemRanges(item);
                var wholeSlot = !rawRanges.length && normalizeStatus(item.status || '') === 'o';
                var rawBusy = answerItemBusy(item);
                targets.forEach(function (card) {
                    var info = cardInfo(card);
                    var date = cardDate(card);
                    var slotStart = info.start * SLOT_MINUTES;
                    var slotEnd = info.end * SLOT_MINUTES;
                    var entry = acc[info.slotId];
                    if (!entry) {
                        entry = acc[info.slotId] = { info: info, ok: [], busy: [] };
                        order.push(info.slotId);
                    }
                    if (wholeSlot) entry.ok.push({ start: slotStart, end: slotEnd });
                    rawRanges.forEach(function (range) {
                        if (!range || typeof range !== 'object') return;
                        var start = parseDateTimeish(range.start || range.from);
                        var end = parseDateTimeish(range.end || range.to);
                        if (start.date && date && normalizeDateText(start.date) !== date) return;
                        if (start.minutes !== null && end.minutes !== null && end.minutes > start.minutes) {
                            entry.ok.push({ start: start.minutes, end: end.minutes });
                        }
                    });
                    rawBusy.forEach(function (event) {
                        var start = parseDateTimeish(eventStart(event));
                        var end = parseDateTimeish(eventEnd(event));
                        if (start.date && date && normalizeDateText(start.date) !== date) return;
                        if (start.minutes === null || end.minutes === null || end.minutes <= start.minutes) return;
                        if (start.minutes >= slotEnd + margin || end.minutes <= slotStart - margin) return;
                        var title = eventTitle(event);
                        var duplicate = entry.busy.some(function (known) {
                            return known.title === title && known.start === start.minutes && known.end === end.minutes;
                        });
                        if (!duplicate) entry.busy.push({ title: title, start: start.minutes, end: end.minutes });
                    });
                });
            });

            var plan = {};
            order.forEach(function (slotId) {
                var entry = acc[slotId];
                var info = entry.info;
                var clipped = clipIntervals(mergeIntervals(entry.ok), info.start * SLOT_MINUTES, info.end * SLOT_MINUTES);
                var blocks = entry.busy.map(function (event) {
                    return { start: event.start - buffers.after, end: event.end + buffers.before };
                });
                var free = subtractIntervals(clipped, blocks).map(snapInterval).filter(Boolean);
                var kept = free.filter(function (range) { return range.end - range.start >= minDurationMinutes; });
                if (!sameIntervals(free, clipped)) stats.adjusted++;
                stats.short += free.length - kept.length;
                plan[slotId] = {
                    ranges: kept.map(function (range) {
                        return { start: range.start / SLOT_MINUTES - info.start, end: range.end / SLOT_MINUTES - info.start };
                    }),
                    busy: entry.busy.sort(function (a, b) { return a.start - b.start; }).map(function (event) {
                        return { title: event.title, start: clockText(event.start), end: clockText(event.end) };
                    })
                };
                stats.slots++;
                stats.ranges += kept.length;
                stats.busy += entry.busy.length;
            });
            return { plan: plan, stats: stats };
        }

        // Replaces the selections of every slot the AI answered for; other slots are left alone.
        function applyPlan(plan) {
            var firstCard = null;
            Object.keys(plan).forEach(function (slotId) {
                selections[slotId] = mergeRanges(plan[slotId].ranges.slice());
                busyEvents[slotId] = plan[slotId].busy;
                if (!firstCard) firstCard = findCard(slotId);
            });
            drag = null;
            resize = null;
            markDirty();
            renderAll();
            return firstCard;
        }

        responseAvailability = {
            preview: previewAvailability,
            apply: applyPlan,
            updateHidden: updateHidden,
            hasSelection: function () {
                return Object.keys(selections).some(function (slotId) { return selections[slotId].length > 0; });
            }
        };

        window.aiteSetAvailability = function (ranges) {
            Object.keys(selections).forEach(function (slotId) {
                selections[slotId] = [];
            });
            (ranges || []).forEach(function (range) {
                var slotId = range.slot_id || range.slotId;
                var card = findCard(slotId);
                var info = card ? cardInfo(card) : null;
                if (!info) return;
                var start = Number(range.start);
                var end = Number(range.end);
                if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end > info.units || end <= start) return;
                if (minDurationUnits > 0 && end - start < minDurationUnits) return;
                selections[slotId].push({ start: start, end: end });
            });
            Object.keys(selections).forEach(function (slotId) {
                selections[slotId] = mergeRanges(selections[slotId]);
            });
            renderAll();
        };

        form.addEventListener('submit', updateHidden);
        renderAll();
    }

    function initResponseEdit() {
        var form = document.getElementById('responseForm');
        var nameInput = document.getElementById('responseName');
        var passwordInput = document.getElementById('editPassword');
        var noteInput = document.getElementById('responseNote');
        var loadButton = document.getElementById('loadResponse');
        var message = document.getElementById('editMessage');
        if (!form || !nameInput || !passwordInput) return;

        if (loadButton) {
            loadButton.addEventListener('click', function () {
                if (message) message.textContent = '';
                var eventId = form.querySelector('input[name="event_id"]').value;
                if (!nameInput.value.trim() || !passwordInput.value) {
                    if (message) message.textContent = tr('error.response_required');
                    (nameInput.value.trim() ? passwordInput : nameInput).focus();
                    return;
                }

                var body = new URLSearchParams();
                body.set('event_id', eventId);
                body.set('name', nameInput.value.trim());
                body.set('edit_password', passwordInput.value);
                body.set('lang', lang);
                loadButton.disabled = true;
                fetch('api.php?action=load_response', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
                    body: body.toString()
                }).then(function (response) {
                    return response.json().then(function (json) {
                        if (!response.ok || !json.ok) throw new Error(json.error || tr('js.load_failed'));
                        return json;
                    });
                }).then(function (json) {
                    if (window.aiteSetAvailability) window.aiteSetAvailability(json.ranges || []);
                    if (window.aiteSetDateOnlyAnswers) window.aiteSetDateOnlyAnswers(json.answers || []);
                    if (noteInput) noteInput.value = json.note || '';
                    if (window.aiteShowResponseEditor) window.aiteShowResponseEditor();
                    if (message) message.textContent = tr('js.previous_loaded');
                }).catch(function (error) {
                    if (message) message.textContent = error instanceof TypeError ? tr('js.network_error') : error.message;
                }).then(function () {
                    loadButton.disabled = false;
                });
            });
        }
    }

    function initDateOnlyResponse() {
        if (!window.AITE_RESPONSE_CONFIG || !window.AITE_RESPONSE_CONFIG.dateOnly) return;
        var checkboxes = Array.prototype.slice.call(document.querySelectorAll('.date-answer-card input[type="checkbox"][data-slot-id]'));
        if (!checkboxes.length) return;

        checkboxes.forEach(function (input) {
            input.addEventListener('change', markDirty);
        });

        function renderDateBusyEvents(slotId, events) {
            var list = null;
            Array.prototype.forEach.call(document.querySelectorAll('.date-busy-list[data-slot-id]'), function (candidate) {
                if (candidate.dataset.slotId === slotId) list = candidate;
            });
            if (!list) return;
            list.innerHTML = '';
            list.hidden = !events.length;
            if (!events.length) return;

            var title = document.createElement('h4');
            title.textContent = tr('js.date_busy_title');
            list.appendChild(title);

            events.forEach(function (event) {
                var row = document.createElement('div');
                row.className = 'ai-busy-item';
                var name = document.createElement('strong');
                name.textContent = eventTitle(event);
                var time = document.createElement('span');
                var start = String(eventStart(event) || '');
                var end = String(eventEnd(event) || '');
                time.textContent = start && end ? start + '-' + end : (start || end || '');
                row.appendChild(name);
                if (time.textContent) row.appendChild(time);
                list.appendChild(row);
            });
        }

        window.aiteSetDateOnlyAnswers = function (answers) {
            var ok = {};
            (answers || []).forEach(function (answer) {
                var slotId = answer.slot_id || answer.slotId || answer.id;
                if (normalizeStatus(answer.status || answer.answer || answer.value) === 'o') ok[slotId] = true;
            });
            checkboxes.forEach(function (input) {
                input.checked = !!ok[input.dataset.slotId];
            });
        };

        function findCheckbox(slotId) {
            return checkboxes.find(function (input) { return input.dataset.slotId === slotId; }) || null;
        }

        var slotDateById = {};
        (window.AITE_RESPONSE_CONFIG.slots || []).forEach(function (slot) {
            var date = parseDateSlot(slot.text);
            if (date) slotDateById[slot.id] = date.date;
        });

        responseDates = {
            preview: function (items) {
                var plan = {};
                var stats = { slots: 0, available: 0, unknown: 0 };
                items.forEach(function (item) {
                    if (!item || typeof item !== 'object') return;
                    var slotId = String(item.slot_id || item.id || item.slotId || '');
                    var targets = findCheckbox(slotId) ? [slotId] : [];
                    if (!targets.length) {
                        var date = answerItemDate(item);
                        targets = date ? checkboxes.filter(function (input) {
                            return slotDateById[input.dataset.slotId] === date;
                        }).map(function (input) { return input.dataset.slotId; }) : [];
                    }
                    if (!targets.length) {
                        stats.unknown++;
                        return;
                    }
                    var status = normalizeStatus(item.status || item.answer || item.value);
                    var busy = answerItemBusy(item);
                    targets.forEach(function (target) {
                        var entry = plan[target] || (plan[target] = { status: null, busy: [] });
                        // A date counts as free if any entry for it says so.
                        if (status === 'o' || (status && entry.status !== 'o')) entry.status = status;
                        entry.busy = entry.busy.concat(busy);
                    });
                });
                Object.keys(plan).forEach(function (slotId) {
                    stats.slots++;
                    if (plan[slotId].status === 'o') stats.available++;
                });
                return { plan: plan, stats: stats };
            },
            apply: function (plan) {
                var first = null;
                Object.keys(plan).forEach(function (slotId) {
                    var input = findCheckbox(slotId);
                    if (!input) return;
                    if (plan[slotId].status) input.checked = plan[slotId].status === 'o';
                    renderDateBusyEvents(slotId, plan[slotId].busy);
                    if (!first) first = input.closest('.date-answer-card');
                });
                markDirty();
                return first;
            },
            hasSelection: function () {
                return checkboxes.some(function (input) { return input.checked; });
            }
        };
    }

    // "Fill with AI" on the response page.
    function initResponseAi() {
        var modal = document.getElementById('aiModal');
        var openButton = document.getElementById('openAiModal');
        if (!modal || !openButton) return;

        var config = window.AITE_RESPONSE_CONFIG || {};
        var dateOnly = !!config.dateOnly;
        var slots = Array.isArray(config.slots) ? config.slots : [];
        var bufferBeforeInput = document.getElementById('aiBufferBefore');
        var bufferAfterInput = document.getElementById('aiBufferAfter');
        var copyButton = document.getElementById('copyPrompt');
        var promptArea = document.getElementById('aiPromptPreview');
        var textarea = document.getElementById('aiJson');
        var message = document.getElementById('aiMessage');
        var applyButton = document.getElementById('applyAi');
        var pending = null;
        var timer = null;

        if (textarea && dateOnly) {
            textarea.placeholder = '[{"date":"2026-07-01","status":"x","busy_events":[{"title":"' + tr('js.prompt_busy_title') + '","start":"13:00","end":"14:00"}]}]';
        }

        function buffers() {
            return {
                before: bufferBeforeInput ? Number(bufferBeforeInput.value || 0) : 0,
                after: bufferAfterInput ? Number(bufferAfterInput.value || 0) : 0
            };
        }

        // Up to two worked examples (one per date) that respect the minimum time and the buffers.
        function examples(b) {
            var minUnits = Number(config.minDurationUnits || 0);
            var busyTitle = tr('js.prompt_busy_title');
            var seen = {};
            var list = [];
            slots.forEach(function (slot) {
                if (list.length >= 2) return;
                if (dateOnly) {
                    var day = parseDateSlot(slot.text);
                    if (!day || seen[day.date]) return;
                    seen[day.date] = true;
                    list.push(list.length
                        ? { date: day.date, status: 'o', busy_events: [] }
                        : { date: day.date, status: 'x', busy_events: [{ title: busyTitle, start: '13:00', end: '14:00' }] });
                    return;
                }
                var parsed = parseSlot(slot.text);
                if (!parsed || seen[parsed.date]) return;
                seen[parsed.date] = true;
                if (list.length && minUnits > 0 && parsed.end - parsed.start >= minUnits) {
                    list.push({ date: parsed.date, ok_ranges: [{ start: timeText(parsed.start), end: timeText(parsed.start + minUnits) }], busy_events: [] });
                    return;
                }
                var busyEnd = Math.min(parsed.start + UNITS_PER_HOUR / 2, parsed.end);
                var okStart = busyEnd + Math.ceil(b.before / SLOT_MINUTES);
                var okRanges = okStart < parsed.end && parsed.end - okStart >= Math.max(1, minUnits)
                    ? [{ start: timeText(okStart), end: timeText(parsed.end) }]
                    : [];
                list.push({ date: parsed.date, ok_ranges: okRanges, busy_events: [{ title: busyTitle, start: timeText(parsed.start), end: timeText(busyEnd) }] });
            });
            return list;
        }

        function answerLinkFor(list) {
            var tokens = [];
            list.forEach(function (entry) {
                if (dateOnly) {
                    if (entry.status === 'o') tokens.push(entry.date);
                    return;
                }
                entry.ok_ranges.forEach(function (range) {
                    tokens.push(entry.date + 'T' + range.start + '-' + range.end);
                });
            });
            var base = config.eventUrl || window.location.href.split('#')[0];
            return base + '#answer=' + (tokens.length ? tokens.join(',') : 'none');
        }

        function buildPrompt() {
            var b = buffers();
            var minMinutes = Number(config.minDurationMinutes || 0);
            var lines = [tr('js.prompt_intro')];
            if (config.timezone) lines.push(tr('js.prompt_timezone', config.timezone));
            if (dateOnly) {
                lines.push(tr('js.prompt_available_dates'));
                lines.push(tr('js.prompt_date_busy_events'));
            } else {
                lines.push(tr('js.prompt_ok_ranges'));
                if (minMinutes > 0) lines.push(tr('js.prompt_min_duration', minMinutes));
                if (b.before > 0) lines.push(tr('js.prompt_buffer_before', b.before, clockText(17 * 60 + b.before)));
                if (b.after > 0) lines.push(tr('js.prompt_buffer_after', b.after, clockText(19 * 60 - b.after)));
                lines.push(tr('js.prompt_partial'));
                lines.push(tr('js.prompt_busy_events'));
                if (b.before > 0 || b.after > 0) lines.push(tr('js.prompt_buffer_margin', Math.max(b.before, b.after)));
                lines.push(tr('js.prompt_hhmm'));
                lines.push(tr('js.prompt_empty'));
            }
            lines.push(tr('js.prompt_date_key'));
            lines.push(tr('js.prompt_json_and_link'));
            lines.push(tr('js.prompt_ascii_quotes'));
            var list = examples(b);
            lines.push('[');
            lines.push(list.map(function (entry) { return '  ' + JSON.stringify(entry); }).join(',\n'));
            lines.push(']');
            lines.push(tr(dateOnly ? 'js.prompt_answer_link_dates' : 'js.prompt_answer_link'));
            lines.push(answerLinkFor(list));
            lines.push('');
            lines.push(tr(dateOnly ? 'js.prompt_slot_dates' : 'js.prompt_slots'));
            slots.forEach(function (slot) {
                var parsed = parseSlot(slot.text);
                if (parsed) lines.push('- ' + isoWithWeekday(parsed.date) + ' ' + timeText(parsed.start) + '-' + timeText(parsed.end));
                else lines.push('- ' + isoWithWeekday(slot.text));
            });
            return lines.join('\n');
        }

        var aiLinks = initAiOpenLinks(modal.querySelector('[data-ai-links]'), buildPrompt);

        function refreshPrompt() {
            var prompt = buildPrompt();
            if (promptArea) promptArea.value = prompt;
            aiLinks.update(prompt);
        }

        function setMessage(text, isError) {
            if (!message) return;
            message.textContent = text || '';
            message.classList.toggle('error', !!isError);
        }

        function evaluate(showErrors) {
            pending = null;
            applyButton.disabled = true;
            var text = textarea.value.trim();
            if (!text) {
                setMessage('');
                return;
            }
            var parsed;
            var items;
            try {
                parsed = parseAiJson(text);
                items = Array.isArray(parsed) ? parsed : pickArray(parsed, ['answers', 'slots', 'items', 'availability']);
            } catch (e) {
                // The AI's answer link works here too, when only the link was pasted.
                var link = text.match(/#answer=([^\s"'<>]+)/);
                var fromLink = link ? parseAnswerLink(decodeLinkPart(link[1].slice(0, 20000)), responseSlotDates(config), dateOnly) : null;
                if (!fromLink) {
                    if (showErrors) setMessage(tr('js.check_json', e.message), true);
                    else setMessage('');
                    return;
                }
                items = fromLink.items;
            }
            if (!items.length) {
                setMessage(tr('js.json_array_error'), true);
                return;
            }
            var notes = [];
            var result;
            if (dateOnly) {
                if (!responseDates) return;
                result = responseDates.preview(items);
                if (!result.stats.slots) {
                    setMessage(tr('js.no_applicable_items') + (result.stats.unknown ? ' ' + tr('js.ai_unknown_slots', result.stats.unknown) : ''), true);
                    return;
                }
                notes.push(tr('js.ai_preview_dates', result.stats.slots, result.stats.available));
            } else {
                if (!responseAvailability) return;
                result = responseAvailability.preview(items, buffers());
                if (!result.stats.slots) {
                    setMessage(tr('js.no_applicable_items') + (result.stats.unknown ? ' ' + tr('js.ai_unknown_slots', result.stats.unknown) : ''), true);
                    return;
                }
                notes.push(tr('js.ai_preview_ranges', result.stats.slots, result.stats.ranges, result.stats.busy));
                if (result.stats.adjusted) notes.push(tr('js.ai_adjusted', result.stats.adjusted));
                if (result.stats.short) notes.push(tr('js.ai_dropped_short', result.stats.short));
            }
            if (result.stats.unknown) notes.push(tr('js.ai_unknown_slots', result.stats.unknown));
            pending = result;
            applyButton.disabled = false;
            setMessage(notes.join(' '));
        }

        if (textarea) {
            textarea.addEventListener('input', function () {
                window.clearTimeout(timer);
                timer = window.setTimeout(function () { evaluate(false); }, 300);
            });
            textarea.addEventListener('blur', function () { evaluate(true); });
        }
        [bufferBeforeInput, bufferAfterInput].forEach(function (input) {
            if (!input) return;
            input.addEventListener('change', function () {
                refreshPrompt();
                if (textarea.value.trim()) evaluate(false);
            });
        });

        if (copyButton) {
            copyButton.addEventListener('click', function () {
                var prompt = buildPrompt();
                if (promptArea) promptArea.value = prompt;
                copyText(prompt).then(function () {
                    flashButton(copyButton, tr('js.copied_to_clipboard'));
                }).catch(function () {
                    var details = promptArea ? promptArea.closest('details') : null;
                    if (details) details.open = true;
                    if (promptArea) {
                        promptArea.focus();
                        promptArea.select();
                    }
                });
            });
        }

        var dialog = setupDialog(modal, {
            onOpen: refreshPrompt,
            initialFocus: function () { return copyButton; }
        });

        applyButton.addEventListener('click', function () {
            if (!pending) evaluate(true);
            if (!pending) return;
            var target = dateOnly ? responseDates.apply(pending.plan) : responseAvailability.apply(pending.plan);
            pending = null;
            applyButton.disabled = true;
            dialog.close();
            var edit = document.getElementById('editMessage');
            if (edit) edit.textContent = tr('js.ai_applied_done');
            if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });

        openButton.addEventListener('click', function () { dialog.open(openButton); });
    }

    function initResponseSubmit() {
        var form = document.getElementById('responseForm');
        var submit = document.getElementById('responseSubmit');
        var errorBox = document.getElementById('responseError');
        var noteInput = document.getElementById('responseNote');
        if (!form || !submit) return;
        var config = window.AITE_RESPONSE_CONFIG || {};

        function showError(text) {
            if (!errorBox) return;
            errorBox.textContent = text || '';
            errorBox.hidden = !text;
            if (text) errorBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }

        if (noteInput) noteInput.addEventListener('input', markDirty);

        form.addEventListener('submit', function (e) {
            e.preventDefault();
            showError('');
            var nameInput = document.getElementById('responseName');
            var passwordInput = document.getElementById('editPassword');
            if (!nameInput.value.trim() || !passwordInput.value) {
                showError(tr('error.response_required'));
                (nameInput.value.trim() ? passwordInput : nameInput).focus();
                return;
            }
            if (responseAvailability) responseAvailability.updateHidden();
            var source = config.dateOnly ? responseDates : responseAvailability;
            var empty = !!source && !source.hasSelection();
            var send = function () { submitFormAsJson(form, submit, showError); };
            if (!empty) {
                send();
                return;
            }
            aiteConfirm({
                title: tr('js.empty_response_title'),
                message: config.dateOnly ? tr('js.empty_dates_body') : tr('js.empty_response_body'),
                okLabel: tr('js.empty_response_submit')
            }).then(function (ok) {
                if (ok) send();
            });
        });
    }

    // event.php#answer=... (written by an AI or an agent) fills the form when the page opens.
    // Nothing is submitted: the user still enters a name and password and reviews the answer.
    function initAnswerLink() {
        var form = document.getElementById('responseForm');
        var notice = document.getElementById('answerLinkNotice');
        if (!form || !notice) return;
        loadAnswerLink(notice);
        // A link pasted into the address bar of this same page only changes the hash.
        window.addEventListener('hashchange', function () { loadAnswerLink(notice); });
    }

    function loadAnswerLink(notice) {
        var match = window.location.hash.match(/^#answer=([\s\S]*)$/);
        if (!match) return;
        // Drop the answer from the address bar so it is not bookmarked, shared or applied again on reload.
        if (window.history && window.history.replaceState) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
        }
        var text = decodeLinkPart(match[1].slice(0, 20000));
        var config = window.AITE_RESPONSE_CONFIG || {};
        var dateOnly = !!config.dateOnly;
        var slotDates = responseSlotDates(config);

        function show(message, ok) {
            notice.textContent = message;
            notice.className = 'notice ' + (ok ? 'success' : 'error');
            notice.hidden = false;
            notice.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }

        var source = dateOnly ? responseDates : responseAvailability;
        var parsedLink = null;
        try {
            parsedLink = parseAnswerLink(text, slotDates, dateOnly);
        } catch (e) {
            parsedLink = null;
        }
        if (!source || !parsedLink) {
            show(tr('js.link_invalid'), false);
            return;
        }
        var result = dateOnly
            ? source.preview(parsedLink.items)
            : source.preview(parsedLink.items, {
                before: Number(config.bufferBeforeMinutes || 0),
                after: Number(config.bufferAfterMinutes || 0)
            });
        source.apply(result.plan);
        if (window.aiteShowResponseEditor) window.aiteShowResponseEditor();

        var notes = [tr('js.link_loaded')];
        notes.push(dateOnly ? tr('js.link_summary_dates', result.stats.available) : tr('js.link_summary_ranges', result.stats.slots, result.stats.ranges));
        if (!dateOnly && result.stats.short) notes.push(tr('js.ai_dropped_short', result.stats.short));
        var ignored = parsedLink.invalid + parsedLink.unmatched + result.stats.unknown;
        if (ignored) notes.push(tr('js.ai_unknown_slots', ignored));
        show(notes.join(' '), true);
    }

    // Forms marked data-confirm ask in a dialog before submitting (used on the admin pages).
    function initConfirmForms() {
        Array.prototype.forEach.call(document.querySelectorAll('form[data-confirm]'), function (form) {
            form.addEventListener('submit', function (e) {
                if (form.dataset.confirmed === '1') return;
                e.preventDefault();
                var submitter = form.querySelector('button[type="submit"]');
                aiteConfirm({
                    title: form.dataset.confirm,
                    danger: form.hasAttribute('data-confirm-danger'),
                    okLabel: submitter ? submitter.textContent.trim() : tr('js.confirm_ok')
                }).then(function (ok) {
                    if (!ok) return;
                    form.dataset.confirmed = '1';
                    form.submit();
                });
            });
        });
    }

    // Event admin page: edit the event name and the description shown to participants.
    function initDetailsEditor() {
        var form = document.querySelector('form[data-details-form]');
        if (!form) return;
        var titleInput = form.querySelector('input[name="title"]');
        var textarea = form.querySelector('textarea[name="description"]');
        var button = form.querySelector('button[type="submit"]');
        var cancel = form.querySelector('[data-details-cancel]');
        var message = form.querySelector('[data-details-message]');
        var counter = form.querySelector('[data-description-count]');
        var editor = form.closest('details');
        var max = Number(textarea.getAttribute('maxlength') || 0);

        function updateCount() {
            if (counter && max) counter.textContent = textarea.value.length + ' / ' + max;
        }
        function showMessage(text, isError) {
            message.textContent = text;
            message.classList.toggle('error', !!isError);
        }

        function onInput() {
            unsaved.dirty = titleInput.value !== titleInput.defaultValue || textarea.value !== textarea.defaultValue;
            updateCount();
            showMessage('');
        }
        titleInput.addEventListener('input', onInput);
        textarea.addEventListener('input', onInput);
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            showMessage('');
            submitFormAsJson(form, button, function (error) { showMessage(error, true); });
        });
        cancel.addEventListener('click', function () {
            titleInput.value = titleInput.defaultValue;
            textarea.value = textarea.defaultValue;
            unsaved.dirty = false;
            updateCount();
            showMessage('');
            if (editor) editor.open = false;
        });
        if (editor) {
            editor.addEventListener('toggle', function () {
                if (editor.open) titleInput.focus();
            });
        }
        updateCount();
    }

    function initTimezoneNotice() {
        var notice = document.getElementById('timezoneNotice');
        var config = window.AITE_RESPONSE_CONFIG || {};
        if (!notice || !config.timezone) return;
        var local = browserTimezone();
        if (!local || local === config.timezone) return;
        var eventOffset = timezoneOffsetMinutes(config.timezone);
        if (eventOffset !== null && eventOffset === timezoneOffsetMinutes(local)) return;
        notice.textContent = tr('js.timezone_mismatch', config.timezone, local);
        notice.hidden = false;
    }

    function initCopyUrlButtons() {
        document.querySelectorAll('.copy-url-button').forEach(function (button) {
            button.addEventListener('click', function () {
                var value = button.getAttribute('data-copy-value') || '';
                if (!value) return;
                copyText(value).then(function () {
                    flashButton(button, tr('js.copied'), 1600);
                }).catch(function () {
                    flashButton(button, tr('js.copy_failed'), 2400);
                });
            });
        });
    }

    function historyItems() {
        try {
            var items = JSON.parse(localStorage.getItem('aiteRecentEvents') || '[]');
            return Array.isArray(items) ? items : [];
        } catch (e) {
            return [];
        }
    }

    function saveHistoryItems(items) {
        try {
            localStorage.setItem('aiteRecentEvents', JSON.stringify(sortedHistoryItems(items).slice(0, 12)));
        } catch (e) {
            // localStorage can be unavailable in restricted browser modes.
        }
    }

    function historyType(item) {
        if (item && (item.type === 'admin' || item.type === 'response')) return item.type;
        return item && String(item.url || '').indexOf('admin.php') >= 0 ? 'admin' : 'response';
    }

    function historyTypeLabel(type) {
        return type === 'admin' ? tr('js.history_admin') : tr('js.history_response');
    }

    function historyDateValue(item, type) {
        if (!item) return null;
        if (type === 'admin') return item.createdAt || null;
        if (item.answeredAt) return item.answeredAt;
        var answered = answeredItems().find(function (candidate) {
            return candidate && ((item.id && String(candidate.id) === String(item.id)) || candidate.url === item.url);
        });
        return answered ? answered.answeredAt : null;
    }

    function historyDateTime(item) {
        var value = historyDateValue(item, historyType(item));
        if (!value) return 0;
        var date = typeof value === 'number' ? new Date(value) : new Date(String(value).replace(' ', 'T'));
        return isNaN(date.getTime()) ? 0 : date.getTime();
    }

    function sortedHistoryItems(items) {
        return (items || []).slice().sort(function (a, b) {
            return historyDateTime(b) - historyDateTime(a);
        });
    }

    function formatHistoryDate(value) {
        if (!value) return '';
        var date = typeof value === 'number' ? new Date(value) : new Date(String(value).replace(' ', 'T'));
        if (isNaN(date.getTime())) return '';
        return date.toLocaleString(lang === 'en' ? 'en-US' : 'ja-JP', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    function historyDateLabel(item, type) {
        var formatted = formatHistoryDate(historyDateValue(item, type));
        if (!formatted) return '';
        return (type === 'admin' ? tr('js.history_created_at') : tr('js.history_answered_at')) + ': ' + formatted;
    }

    function recordEventHistory() {
        var item = window.AITE_EVENT_HISTORY_ITEM;
        if (!item || !item.title || !item.url || !window.localStorage) return;
        var existing = null;
        var items = historyItems().filter(function (candidate) {
            if (candidate.url === item.url) existing = candidate;
            return candidate.url !== item.url;
        });
        var type = historyType(item);
        items.unshift({
            id: item.id ? String(item.id) : '',
            title: String(item.title),
            url: String(item.url),
            type: type,
            createdAt: item.createdAt || null,
            answeredAt: type === 'response' && existing ? existing.answeredAt || null : null,
            viewedAt: Date.now()
        });
        saveHistoryItems(items);
    }

    function historyEventId(item) {
        if (!item) return '';
        if (item.id) return String(item.id);
        var match = String(item.url || '').match(/[?&]id=([^&#]+)/);
        return match ? decodeURIComponent(match[1]) : '';
    }

    var expiredEventIds = {};

    function renderRecentEvents() {
        var section = document.getElementById('recentEvents');
        var list = document.getElementById('recentEventList');
        if (!section || !list || !window.localStorage) return;

        var items = sortedHistoryItems(historyItems());
        section.hidden = items.length === 0;
        list.innerHTML = '';
        items.forEach(function (item) {
            if (!item || !item.title || !item.url) return;
            var expired = expiredEventIds[historyEventId(item)] === true;

            var card = document.createElement('article');
            card.className = 'recent-event-card' + (expired ? ' recent-event-card-expired' : '');

            var link = document.createElement(expired ? 'div' : 'a');
            if (!expired) link.href = item.url;
            link.className = 'recent-event-link';

            var title = document.createElement('strong');
            title.textContent = item.title;
            var typeName = historyType(item);
            var type = document.createElement('span');
            type.className = 'recent-event-type recent-event-type-' + typeName;
            type.textContent = historyTypeLabel(typeName);
            link.appendChild(title);
            link.appendChild(type);
            if (expired) {
                var expiredBadge = document.createElement('span');
                expiredBadge.className = 'recent-event-type recent-event-type-expired';
                expiredBadge.textContent = tr('js.history_expired');
                link.appendChild(expiredBadge);
            }
            var dateLabel = historyDateLabel(item, typeName);
            if (dateLabel) {
                var meta = document.createElement('span');
                meta.className = 'recent-event-meta';
                meta.textContent = dateLabel;
                link.appendChild(meta);
            }

            var remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'icon-button recent-event-delete';
            remove.setAttribute('aria-label', tr('js.delete_history'));
            remove.title = tr('js.delete_history');
            remove.appendChild(icon('trash'));
            remove.addEventListener('click', function () {
                saveHistoryItems(historyItems().filter(function (candidate) {
                    return candidate.url !== item.url;
                }));
                renderRecentEvents();
            });

            card.appendChild(link);
            card.appendChild(remove);
            list.appendChild(card);
        });
        section.hidden = list.children.length === 0;
    }

    function refreshExpiredEvents() {
        var list = document.getElementById('recentEventList');
        if (!list || !window.localStorage || !window.fetch) return;
        var ids = [];
        historyItems().forEach(function (item) {
            var id = historyEventId(item);
            if (id && ids.indexOf(id) < 0) ids.push(id);
        });
        if (!ids.length) return;

        var body = new URLSearchParams();
        ids.forEach(function (id) {
            body.append('ids[]', id);
        });
        fetch('api.php?action=events_exist', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
            body: body.toString()
        }).then(function (response) {
            return response.json();
        }).then(function (json) {
            if (!json || !json.ok || !json.exists) return;
            var changed = false;
            ids.forEach(function (id) {
                if (json.exists[id] === false && !expiredEventIds[id]) {
                    expiredEventIds[id] = true;
                    changed = true;
                }
            });
            // Organizers can rename events; keep the stored titles current.
            var titles = json.titles && typeof json.titles === 'object' ? json.titles : {};
            var renamed = false;
            var items = historyItems().map(function (item) {
                var title = titles[historyEventId(item)];
                if (item && typeof title === 'string' && title !== '' && item.title !== title) {
                    item.title = title;
                    renamed = true;
                }
                return item;
            });
            if (renamed) {
                saveHistoryItems(items);
                changed = true;
            }
            if (changed) renderRecentEvents();
        }).catch(function () {
            // Network errors leave the list untouched.
        });
    }

    function answeredItems() {
        try {
            var items = JSON.parse(localStorage.getItem('aiteAnsweredResponses') || '[]');
            return Array.isArray(items) ? items : [];
        } catch (e) {
            return [];
        }
    }

    function saveAnsweredItems(items) {
        try {
            localStorage.setItem('aiteAnsweredResponses', JSON.stringify(items.slice(0, 50)));
        } catch (e) {
            // localStorage can be unavailable in restricted browser modes.
        }
    }

    function currentResponseState() {
        var state = window.AITE_RESPONSE_STATE || null;
        if (!state || !state.id || !state.url) return null;
        return state;
    }

    function recordAnsweredResponse() {
        var state = currentResponseState();
        if (!state || !state.saved || !window.localStorage) return;
        var answeredAt = Date.now();
        var items = answeredItems().filter(function (item) {
            return String(item.id || '') !== String(state.id) && item.url !== state.url;
        });
        items.unshift({
            id: String(state.id),
            title: String(state.title || ''),
            url: String(state.url),
            answeredAt: answeredAt
        });
        saveAnsweredItems(items);

        var history = historyItems();
        var matched = false;
        history = history.map(function (item) {
            if (!item || (String(item.id || '') !== String(state.id) && item.url !== state.url)) return item;
            matched = true;
            item.answeredAt = answeredAt;
            return item;
        });
        if (!matched) {
            history.unshift({
                id: String(state.id),
                title: String(state.title || ''),
                url: String(state.url),
                type: 'response',
                answeredAt: answeredAt,
                viewedAt: answeredAt
            });
        }
        saveHistoryItems(history);
    }

    function hasAnsweredCurrentResponse() {
        var state = currentResponseState();
        if (!state || !window.localStorage) return false;
        return answeredItems().some(function (item) {
            return item && (item.id === state.id || item.url === state.url);
        });
    }

    function initAnsweredResponseMode() {
        var form = document.getElementById('responseForm');
        var summary = document.getElementById('summaryCard');
        var notice = document.getElementById('answeredNotice');
        var answerList = document.getElementById('answerList');
        var submit = document.getElementById('responseSubmit');
        var aiButton = document.getElementById('openAiModal');
        if (!form || !answerList || !submit) return;

        function setEditing(enabled) {
            answerList.hidden = !enabled;
            submit.hidden = !enabled;
            if (aiButton) aiButton.hidden = !enabled;
            form.classList.toggle('response-edit-minimal', !enabled);
        }

        function setCardOrder(answered) {
            if (!summary || !form.parentNode) return;
            if (answered) form.parentNode.insertBefore(summary, form);
            else form.parentNode.insertBefore(form, summary);
        }

        window.aiteShowResponseEditor = function () {
            setEditing(true);
        };

        if (!hasAnsweredCurrentResponse()) {
            setCardOrder(false);
            setEditing(true);
            return;
        }

        setCardOrder(true);
        if (notice) notice.hidden = false;
        setEditing(false);
    }

    document.addEventListener('DOMContentLoaded', function () {
        recordEventHistory();
        recordAnsweredResponse();
        renderRecentEvents();
        refreshExpiredEvents();
        initCopyUrlButtons();
        initConfirmForms();
        initCreateAi(initCreate());
        initAnsweredResponseMode();
        initAvailabilityResponse();
        initDateOnlyResponse();
        initResponseEdit();
        initResponseAi();
        initResponseSubmit();
        initAnswerLink();
        initDetailsEditor();
        initTimezoneNotice();
    });
}());
