<?php
require_once __DIR__ . '/api.php';
$errorMessage = request_error_message();
$prefill = create_prefill();
$minDurationValue = $prefill['min'] ?? 60;
$bufferEnabled = $prefill['before'] > 0 || $prefill['after'] > 0;
$bufferBefore = $bufferEnabled ? $prefill['before'] : 15;
$bufferAfter = $bufferEnabled ? $prefill['after'] : 15;
$prefillLink = base_url() . '/create.php?title=' . rawurlencode(t('create.event_name_placeholder')) . '&slots=2026-07-01T13:00-15:00,2026-07-02T10:00-12:00&min=60&before=15&after=15';
$weekdayOrder = [1, 2, 3, 4, 5, 6, 0];
$weekdayNames = explode(',', t('js.weekdays_short'));
?>
<!doctype html>
<html lang="<?= h(current_lang()) ?>">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <?php page_head(t('create.title')); ?>
</head>
<body>
<header class="topbar">
    <a class="brand brand-icon-link" href="index.php" aria-label="aite"><img src="assets/aite-icon.png" alt="" width="30" height="30"></a>
</header>

<main class="page">
    <form class="stack" method="post" action="api.php?action=create" id="createForm" novalidate>
        <input type="hidden" name="slots" id="slotsInput">
        <input type="hidden" name="lang" value="<?= h(current_lang()) ?>">
        <input type="hidden" name="timezone" id="eventTimezone" value="<?= h($prefill['timezone']) ?>">

        <section class="card stack create-basics">
            <h1><?= h(t('create.heading')) ?></h1>
            <p class="notice error" id="createError" role="alert"<?= $errorMessage === '' ? ' hidden' : '' ?>><?= h($errorMessage) ?></p>
            <?php if ($prefill['active']): ?>
                <p class="notice success">
                    <?= h(t('create.prefill_loaded')) ?>
                    <?php if ($prefill['invalid'] > 0): ?>
                        <br><?= h(t('create.prefill_invalid', $prefill['invalid'])) ?>
                    <?php endif; ?>
                </p>
            <?php endif; ?>
            <label>
                <span><?= h(t('create.event_name')) ?></span>
                <input name="title" id="eventTitle" required maxlength="120" autocomplete="off" value="<?= h($prefill['title']) ?>" placeholder="<?= h(t('create.event_name_placeholder')) ?>">
            </label>
            <label class="check-row">
                <input type="checkbox" id="descriptionToggle"<?= $prefill['description'] !== '' ? ' checked' : '' ?>>
                <span><?= h(t('create.add_description')) ?></span>
            </label>
            <div id="descriptionPanel" hidden>
                <label>
                    <span><?= h(t('create.description')) ?></span>
                    <textarea name="description" rows="3" maxlength="5000" placeholder="<?= h(t('create.description_placeholder')) ?>" disabled><?= h($prefill['description']) ?></textarea>
                </label>
            </div>
            <label class="check-row">
                <input type="checkbox" id="dateOnlyToggle" name="date_only" value="1"<?= $prefill['date_only'] ? ' checked' : '' ?>>
                <span><?= h(t('create.date_only_mode')) ?></span>
            </label>
            <p class="hint" id="dateOnlyHint" hidden><?= h(t('create.date_only_hint')) ?></p>
            <label class="check-row" data-time-option>
                <input type="checkbox" id="minDurationToggle" name="min_duration_enabled" value="1"<?= $prefill['min'] !== null ? ' checked' : '' ?>>
                <span><?= h(t('create.add_min_duration')) ?></span>
            </label>
            <div id="minDurationPanel" hidden>
                <label>
                    <span><?= h(t('create.min_duration')) ?></span>
                    <input type="number" name="min_duration_minutes" id="minDurationMinutes" min="5" max="1440" step="5" inputmode="numeric" value="<?= (int)$minDurationValue ?>" list="minDurationChoices" disabled>
                </label>
                <datalist id="minDurationChoices">
                    <?php foreach ([15, 30, 45, 60, 90, 100, 120, 180] as $minutes): ?>
                        <option value="<?= $minutes ?>"></option>
                    <?php endforeach; ?>
                </datalist>
                <p class="hint"><?= h(t('create.min_duration_hint')) ?></p>
            </div>
            <label class="check-row" data-time-option>
                <input type="checkbox" id="bufferToggle" name="buffer_enabled" value="1"<?= $bufferEnabled ? ' checked' : '' ?>>
                <span><?= h(t('create.add_buffer')) ?></span>
            </label>
            <div id="bufferPanel" hidden>
                <div class="buffer-row">
                    <label>
                        <span><?= h(t('create.buffer_before')) ?></span>
                        <select name="buffer_before_minutes" id="bufferBefore" disabled><?php render_buffer_options($bufferBefore); ?></select>
                    </label>
                    <label>
                        <span><?= h(t('create.buffer_after')) ?></span>
                        <select name="buffer_after_minutes" id="bufferAfter" disabled><?php render_buffer_options($bufferAfter); ?></select>
                    </label>
                </div>
                <p class="hint"><?= h(t('create.buffer_hint')) ?></p>
            </div>
        </section>

        <section class="card stack locked-card" id="slotSection" aria-disabled="true">
            <div class="section-head">
                <h2><?= h(t('create.slots')) ?></h2>
                <div class="slot-section-actions">
                    <button type="button" class="button small ai-search-button" id="openCreateAi"><?= h(t('create.ai_search')) ?></button>
                    <button type="button" class="button small secondary" id="manualToggle" aria-expanded="false" aria-controls="manualPanel"><?= h(t('create.manual_mode')) ?></button>
                </div>
            </div>
            <p class="notice neutral locked-message" id="slotLockedMessage"><?= h(t('create.slots_locked')) ?></p>
            <p class="hint timezone-note" id="timezoneNote" data-template="<?= h(t('create.timezone_note')) ?>" hidden></p>

            <div class="calendar-head">
                <button type="button" class="icon-button" id="prevMonth" aria-label="<?= h(t('create.prev_month')) ?>"><span class="icon icon-nav-arrow-left" aria-hidden="true"></span></button>
                <strong id="monthLabel" aria-live="polite"></strong>
                <button type="button" class="icon-button" id="nextMonth" aria-label="<?= h(t('create.next_month')) ?>"><span class="icon icon-nav-arrow-right" aria-hidden="true"></span></button>
            </div>
            <div class="calendar" id="calendar"></div>

            <div class="timeline-wrap" id="timelineWrap" hidden>
                <div class="section-head">
                    <h3 id="timelineTitle"></h3>
                    <div class="timeline-actions">
                        <button type="button" class="button small secondary" id="timelineRangeToggle"
                            data-full-label="<?= h(t('create.show_full_range')) ?>"
                            data-standard-label="<?= h(t('create.show_standard_range')) ?>"></button>
                        <button type="button" class="button small secondary" id="closeTimeline"><?= h(t('create.close')) ?></button>
                    </div>
                </div>
                <p class="hint" id="timelineHint" data-time-hint="<?= h(t('create.timeline_hint')) ?>" data-date-hint="<?= h(t('create.date_only_timeline_hint')) ?>"><?= h(t('create.timeline_hint')) ?></p>
                <div class="timeline" id="timeline"></div>
                <div class="timeline-time-input">
                    <label>
                        <span><?= h(t('create.time_input_start')) ?></span>
                        <input type="time" id="timelineStart" step="300" value="09:00">
                    </label>
                    <label>
                        <span><?= h(t('create.time_input_end')) ?></span>
                        <input type="time" id="timelineEnd" step="300" value="10:00">
                    </label>
                    <button type="button" class="button small" id="timelineAdd"><?= h(t('create.time_input_add')) ?></button>
                </div>
            </div>

            <div class="manual" id="manualPanel" hidden>
                <label>
                    <span id="manualLabel" data-time-label="<?= h(t('create.manual_slots')) ?>" data-date-label="<?= h(t('create.manual_dates')) ?>"><?= h(t('create.manual_slots')) ?></span>
                    <textarea id="manualSlots" rows="5" placeholder="2026-07-01 9:00-10:00&#10;2026-07-02 13:00-14:00" aria-describedby="manualFormatHint manualMessage"></textarea>
                </label>
                <p class="hint manual-format-hint" id="manualFormatHint"
                    data-time-hint="<?= h(t('create.manual_slots_hint')) ?>"
                    data-date-hint="<?= h(t('create.manual_dates_hint')) ?>"><?= h(t('create.manual_slots_hint')) ?></p>
                <span class="inline-message error" id="manualMessage"></span>
                <button type="button" class="button small" id="mergeManual"><?= h(t('create.apply')) ?></button>
            </div>

            <div class="selected-slots">
                <h3><?= h(t('create.selected')) ?> <span class="count-badge" id="selectedCount">0</span></h3>
                <p class="inline-message" id="slotMessage" role="status" aria-live="polite"></p>
                <div class="slot-list" id="selectedSlots"></div>
            </div>
        </section>

        <button class="button primary full" type="submit" id="createSubmit" disabled><?= h(t('create.submit')) ?></button>

        <details class="agent-guide">
            <summary><?= h(t('create.agent_guide_title')) ?></summary>
            <div class="agent-guide-body">
                <p><?= h(t('create.agent_guide_manual')) ?></p>
                <p><?= h(t('create.agent_guide_link')) ?></p>
                <pre class="agent-guide-code"><code><?= h($prefillLink) ?></code></pre>
                <p><?= h(t('create.agent_guide_more')) ?>: <a href="llms.txt">llms.txt</a></p>
            </div>
        </details>
    </form>

    <div class="modal-backdrop" id="createAiModal" hidden>
        <section class="card stack modal-card ai-modal" role="dialog" aria-modal="true" aria-labelledby="createAiTitle">
            <div class="section-head">
                <h2 id="createAiTitle"><?= h(t('cai.title')) ?></h2>
                <button type="button" class="icon-button modal-close" data-dialog-close aria-label="<?= h(t('common.close')) ?>" title="<?= h(t('common.close')) ?>"><span class="icon icon-xmark" aria-hidden="true"></span></button>
            </div>
            <p class="hint"><?= h(t('cai.lead')) ?></p>
            <ol class="ai-steps">
                <li class="ai-step">
                    <h3><span class="step-badge" aria-hidden="true">1</span><?= h(t('cai.step_conditions')) ?></h3>
                    <div class="ai-condition-grid">
                        <label><span><?= h(t('cai.period_from')) ?></span><input type="date" id="caiFrom"></label>
                        <label><span><?= h(t('cai.period_to')) ?></span><input type="date" id="caiTo"></label>
                        <label><span><?= h(t('cai.band_start')) ?></span><input type="time" id="caiBandStart" step="300" value="09:00"></label>
                        <label><span><?= h(t('cai.band_end')) ?></span><input type="time" id="caiBandEnd" step="300" value="18:00"></label>
                        <label data-cai-time-only>
                            <span><?= h(t('cai.duration')) ?></span>
                            <select id="caiDuration">
                                <?php foreach ([15, 30, 45, 60, 90, 100, 120, 150, 180, 240] as $minutes): ?>
                                    <option value="<?= $minutes ?>"<?= $minutes === 60 ? ' selected' : '' ?>><?= h(t('common.minutes', $minutes)) ?></option>
                                <?php endforeach; ?>
                            </select>
                        </label>
                    </div>
                    <fieldset class="weekday-picker">
                        <legend><?= h(t('cai.weekdays')) ?></legend>
                        <?php foreach ($weekdayOrder as $day): ?>
                            <label class="weekday-option">
                                <input type="checkbox" name="caiWeekday" value="<?= $day ?>"<?= $day >= 1 && $day <= 5 ? ' checked' : '' ?>>
                                <span><?= h($weekdayNames[$day] ?? (string)$day) ?></span>
                            </label>
                        <?php endforeach; ?>
                    </fieldset>
                    <div class="buffer-row" data-cai-time-only>
                        <label>
                            <span><?= h(t('create.buffer_before')) ?></span>
                            <select id="caiBufferBefore"><?php render_buffer_options($bufferEnabled ? $bufferBefore : 0); ?></select>
                        </label>
                        <label>
                            <span><?= h(t('create.buffer_after')) ?></span>
                            <select id="caiBufferAfter"><?php render_buffer_options($bufferEnabled ? $bufferAfter : 0); ?></select>
                        </label>
                    </div>
                    <p class="hint" data-cai-time-only><?= h(t('event.ai_buffer_hint')) ?></p>
                    <label>
                        <span><?= h(t('cai.extra')) ?></span>
                        <textarea id="caiExtra" rows="2" maxlength="500" placeholder="<?= h(t('cai.extra_placeholder')) ?>"></textarea>
                    </label>
                    <p class="inline-message error" id="caiConditionMessage" role="alert"></p>
                </li>
                <li class="ai-step">
                    <h3><span class="step-badge" aria-hidden="true">2</span><?= h(t('cai.step_prompt')) ?></h3>
                    <button type="button" class="button primary" id="caiCopy"><?= h(t('cai.copy')) ?></button>
                    <?php render_ai_open_links(); ?>
                    <details class="prompt-preview">
                        <summary><?= h(t('cai.show_prompt')) ?></summary>
                        <textarea id="caiPrompt" rows="12" readonly aria-label="<?= h(t('cai.show_prompt')) ?>"></textarea>
                    </details>
                </li>
                <li class="ai-step">
                    <h3><span class="step-badge" aria-hidden="true">3</span><?= h(t('cai.step_result')) ?></h3>
                    <label>
                        <span><?= h(t('cai.result_label')) ?></span>
                        <textarea id="caiResult" rows="6" spellcheck="false" placeholder='{"candidates":[{"date":"2026-07-01","start":"13:15","end":"15:00"}],"busy_events":[]}'></textarea>
                    </label>
                    <p class="inline-message" id="caiMessage" role="status" aria-live="polite"></p>
                    <div class="ai-preview" id="caiPreview" hidden></div>
                    <label class="check-row compact-check" id="caiSetMinRow" hidden>
                        <input type="checkbox" id="caiSetMin" checked>
                        <span id="caiSetMinLabel"></span>
                    </label>
                    <button type="button" class="button primary full" id="caiApply" disabled><?= h(t('cai.apply')) ?></button>
                </li>
            </ol>
        </section>
    </div>
</main>

<?php site_footer(); ?>
<?php js_i18n(); ?>
<script<?= nonce_attr() ?>>window.AITE_CREATE_PREFILL=<?= js_json(['slots' => $prefill['slots'], 'dateOnly' => $prefill['date_only']]) ?>;window.AITE_CREATE_CONFIG=<?= js_json(['maxSlots' => MAX_SLOTS, 'slotMinutes' => SLOT_MINUTES]) ?>;</script>
<script src="app.js"></script>
</body>
</html>
