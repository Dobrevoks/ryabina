/* Стоматология «Рябина»: один файл, без библиотек, подключён с defer.
   1. Нижняя панель телефона и cookie-баннер появляются, когда кнопка первого экрана ушла с экрана.
   2. Cookie-баннер: выбор помним в localStorage, после выбора фокус возвращается туда, где был.
      Пока панель и баннер видны, их высота — в --bottom-ui (отступ снизу и scroll-padding).
   3. Квиз: ответы живут только в переменных этой страницы, никуда не сохраняются.
   4. Карта: iframe Яндекса вставляется только по нажатию, фокус переходит на карту.
   5. Мессенджеры: ссылки-заглушки #max и #telegram страницу не прокручивают.
   6. Форма записи: проверка, маска телефона, выбор дня и времени по расписанию,
      показ «как придёт заявка» (никуда не отправляется). */
(function () {
  'use strict';

  var NBSP = ' ';

  /* ---------- 1–2. Нижняя панель и cookie-баннер ---------- */

  var tabbar = document.querySelector('.tabbar');
  var heroCta = document.querySelector('[data-hero-cta]');
  var cookie = document.querySelector('[data-cookie]');
  var COOKIE_KEY = 'ryabina-cookie';

  function readChoice() {
    try { return localStorage.getItem(COOKIE_KEY); } catch (e) { return null; }
  }

  function saveChoice(value) {
    try { localStorage.setItem(COOKIE_KEY, value); } catch (e) { /* приватный режим: просто закрываем */ }
  }

  var cookieOpen = Boolean(cookie) && !readChoice();

  var root = document.documentElement;
  var bottomShown = false;

  /* Суммарная высота того, что видно внизу экрана: панель (до 768) и баннер */
  function updateBottomUi() {
    var total = 0;
    if (tabbar && bottomShown && getComputedStyle(tabbar).display !== 'none') {
      total += tabbar.getBoundingClientRect().height;
    }
    if (cookie && !cookie.hidden) {
      total += cookie.getBoundingClientRect().height;
    }
    if (total > 0) {
      root.style.setProperty('--bottom-ui', Math.ceil(total) + 'px');
    } else {
      root.style.removeProperty('--bottom-ui');
    }
    return total;
  }

  /* Если элемент в фокусе (с клавиатуры) оказался под появившейся панелью или баннером — поднять его */
  function keepFocusVisible(total) {
    var el = document.activeElement;
    if (!el || el === document.body || !total) return;
    if (el.closest('.tabbar, .cookie') || !el.matches(':focus-visible')) return;
    var r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > window.innerHeight - total) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }

  function setBottomUi(show) {
    bottomShown = show;
    if (tabbar) {
      tabbar.classList.toggle('is-shown', show);
      tabbar.inert = !show;
    }
    if (cookie && cookieOpen) {
      cookie.hidden = !show;
    }
    keepFocusVisible(updateBottomUi());
  }

  /* Кнопка первого экрана, ушедшая под закреплённую шапку, уже не видна:
     верх области наблюдения сдвигаем на высоту шапки, иначе панель не появится (замечание с телефона 06.12.2026) */
  if (heroCta && 'IntersectionObserver' in window) {
    setBottomUi(false);
    var header = document.querySelector('.site-header');
    var ctaObserver = null;
    var observedTop = -1;
    var watchHeroCta = function () {
      var top = header ? Math.round(header.getBoundingClientRect().height) : 0;
      if (top === observedTop) return;
      observedTop = top;
      if (ctaObserver) ctaObserver.disconnect();
      ctaObserver = new IntersectionObserver(function (entries) {
        setBottomUi(!entries[0].isIntersecting);
      }, { rootMargin: '-' + top + 'px 0px 0px 0px' });
      ctaObserver.observe(heroCta);
    };
    watchHeroCta();
    if (header && 'ResizeObserver' in window) {
      new ResizeObserver(watchHeroCta).observe(header);
    }
  } else {
    setBottomUi(true);
  }

  /* Высота баннера меняется с шириной окна (перенос текста) */
  if ('ResizeObserver' in window) {
    var sizes = new ResizeObserver(function () { updateBottomUi(); });
    if (cookie) sizes.observe(cookie);
    if (tabbar) sizes.observe(tabbar);
  }

  if (cookie) {
    /* Последний элемент в фокусе вне баннера: после выбора возвращаемся к нему */
    var focusBefore = null;
    document.addEventListener('focusin', function (event) {
      if (!cookie.contains(event.target)) focusBefore = event.target;
    });

    cookie.addEventListener('click', function (event) {
      var button = event.target.closest('[data-cookie-choice]');
      if (!button) return;
      saveChoice(button.getAttribute('data-cookie-choice'));
      cookieOpen = false;
      cookie.hidden = true;
      updateBottomUi();
      /* «Согласен»: на боевом сайте здесь подключается Яндекс Метрика (только после согласия) */

      var target = focusBefore;
      if (!target || !target.isConnected || !target.getClientRects().length) {
        target = document.querySelector('main h1, main h2');
        if (target && !target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      }
      if (target) target.focus({ preventScroll: true });
    });
  }

  /* ---------- 3. Квиз ---------- */

  var quizSection = document.getElementById('quiz');
  var quiz = document.querySelector('[data-quiz]');

  if (quizSection && quiz) {
    var DOCTORS = {
      belousova: 'Наталья Белоусова, стоматолог-терапевт, стаж 16' + NBSP + 'лет',
      zakharov: 'Андрей Захаров, хирург-имплантолог, стаж 14' + NBSP + 'лет',
      sukhorukov: 'Павел Сухоруков, стоматолог-ортопед, стаж 19' + NBSP + 'лет',
      mironova: 'Елена Миронова, детский стоматолог, стаж 11' + NBSP + 'лет'
    };
    var EXAM = 'Осмотр и' + NBSP + 'план лечения, 600' + NBSP + '₽.';
    var RESULTS = {
      treat: [DOCTORS.belousova, EXAM + ' Лечение кариеса от' + NBSP + '6' + NBSP + '500' + NBSP + '₽.'],
      remove: [DOCTORS.zakharov, EXAM + ' Удаление от' + NBSP + '3' + NBSP + '500' + NBSP + '₽.'],
      implant: [DOCTORS.zakharov, EXAM + ' Перед операцией' + NBSP + '— КТ. Имплант от' + NBSP + '26' + NBSP + '000' + NBSP + '₽.'],
      crown: [DOCTORS.sukhorukov, EXAM + ' Коронка от' + NBSP + '15' + NBSP + '000' + NBSP + '₽.'],
      hygiene: [DOCTORS.belousova, 'Отдельный осмотр не' + NBSP + 'нужен: гигиена от' + NBSP + '4' + NBSP + '500' + NBSP + '₽.'],
      child: [DOCTORS.mironova, 'Знакомство и' + NBSP + 'осмотр, 600' + NBSP + '₽. Часто первый визит проходит без' + NBSP + 'лечения.'],
      unknown: [DOCTORS.belousova, EXAM]
    };
    var WHEN = {
      today: 'Позвоните нам: в' + NBSP + 'расписании каждого дня оставлены окна для срочных случаев, и' + NBSP + 'обычно мы' + NBSP + 'принимаем в' + NBSP + 'тот' + NBSP + 'же' + NBSP + 'день.',
      soon: 'Плановый приём' + NBSP + '— как правило, в' + NBSP + 'течение двух-трёх' + NBSP + 'дней.'
    };

    var steps = {};
    Array.prototype.forEach.call(quiz.querySelectorAll('[data-quiz-step]'), function (el) {
      steps[el.getAttribute('data-quiz-step')] = el;
    });
    var answers = { need: null };

    var showStep = function (name) {
      Object.keys(steps).forEach(function (key) {
        steps[key].hidden = key !== name;
        steps[key].classList.remove('is-entering');
      });
      var step = steps[name];
      void step.offsetWidth;            /* перезапуск анимации входа */
      step.classList.add('is-entering');
      step.querySelector('.quiz__title').focus({ preventScroll: true });
      var top = step.getBoundingClientRect().top;
      var header = document.querySelector('.site-header');
      var headerBottom = header ? header.getBoundingClientRect().bottom : 0;
      if (top < headerBottom || top > window.innerHeight * 0.6) {
        step.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      }
    };

    quiz.addEventListener('click', function (event) {
      var need = event.target.closest('[data-need]');
      var when = event.target.closest('[data-when]');
      var restart = event.target.closest('[data-quiz-restart]');
      if (need) {
        answers.need = need.getAttribute('data-need');
        showStep('when');
      } else if (when && answers.need) {
        var whenKey = when.getAttribute('data-when');
        var result = RESULTS[answers.need];
        quiz.querySelector('[data-quiz-doctor]').textContent = result[0];
        quiz.querySelector('[data-quiz-first]').textContent = result[1];
        quiz.querySelector('[data-quiz-when]').textContent = WHEN[whenKey];
        Array.prototype.forEach.call(quiz.querySelectorAll('[data-quiz-action]'), function (el) {
          el.hidden = el.getAttribute('data-quiz-action') !== whenKey;
        });
        showStep('result');
      } else if (restart) {
        answers.need = null;
        showStep('need');
      }
    });

    quizSection.hidden = false;
  }

  /* ---------- 4. Карта по нажатию ---------- */

  var mapButton = document.querySelector('[data-map-button]');
  var mapSlot = document.querySelector('[data-map]');
  if (mapButton && mapSlot) {
    mapButton.addEventListener('click', function () {
      if (!mapSlot.firstElementChild) {
        var frame = document.createElement('iframe');
        frame.src = mapSlot.getAttribute('data-map');
        frame.title = mapSlot.getAttribute('data-map-title');
        frame.loading = 'lazy';
        frame.referrerPolicy = 'no-referrer-when-downgrade';
        mapSlot.appendChild(frame);
      }
      mapSlot.hidden = false;
      mapButton.hidden = true;
      mapSlot.firstElementChild.focus();   /* кнопка спряталась: фокус не падает в начало страницы */
    });
  }

  /* ---------- 5. Мессенджеры: заглушки до адресов клиники ---------- */

  Array.prototype.forEach.call(document.querySelectorAll('a[href="#max"], a[href="#telegram"]'), function (link) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
    });
  });

  /* ---------- 6. Форма записи: показывает, как придёт заявка; никуда не отправляет ---------- */

  var form = document.querySelector('[data-booking-form]');
  if (!form) return;

  var phone = form.elements.phone;
  var preview = document.querySelector('[data-preview]');
  var submitted = false;

  /* Маска +7 (XXX) XXX-XX-XX. Из поля берём 10 цифр номера после кода страны:
     «+7» в начале — это код; вставленные «8 999…» и «7 999…» (11 цифр) — тоже. */
  var phoneDigits = function (value) {
    var digits = value.replace(/\D/g, '');
    if (/^\s*\+7/.test(value)) digits = digits.slice(1);
    if (digits.length === 11 && /^[78]/.test(digits)) digits = digits.slice(1);
    return digits.slice(0, 10);
  };

  /* Разделители ставим только перед следующей цифрой, чтобы Backspace их не «застревал» */
  var formatPhone = function (digits) {
    if (!digits) return '';
    var out = '+7 (' + digits.slice(0, 3);
    if (digits.length > 3) out += ') ' + digits.slice(3, 6);
    if (digits.length > 6) out += '-' + digits.slice(6, 8);
    if (digits.length > 8) out += '-' + digits.slice(8, 10);
    return out;
  };

  phone.addEventListener('input', function () {
    var digits = phoneDigits(phone.value);
    phone.value = formatPhone(digits);
    if (submitted) validate(false);
  });

  phone.addEventListener('focus', function () {
    if (!phone.value) phone.value = '+7 (';
  });

  phone.addEventListener('blur', function () {
    if (phone.value === '+7 (') phone.value = '';
  });

  form.elements.name.addEventListener('input', function () { if (submitted) validate(false); });
  form.elements.consent.addEventListener('change', function () { if (submitted) validate(false); });

  var setError = function (field, message) {
    var box = field.closest('[data-field]');
    var error = box.querySelector('[data-error]');
    box.classList.toggle('field--error', Boolean(message));
    field.setAttribute('aria-invalid', message ? 'true' : 'false');
    error.textContent = message || '';
    error.hidden = !message;
  };

  var validate = function (focusFirst) {
    var problems = [];
    var name = form.elements.name;
    var consent = form.elements.consent;

    var nameOk = name.value.trim().length > 0;
    setError(name, nameOk ? '' : 'Напишите, как к' + NBSP + 'Вам обращаться');
    if (!nameOk) problems.push(name);

    var phoneOk = phoneDigits(phone.value).length === 10;
    setError(phone, phoneOk ? '' : 'Нужно 10' + NBSP + 'цифр после +7');
    if (!phoneOk) problems.push(phone);

    setError(consent, consent.checked ? '' : 'Отметьте согласие, без него мы' + NBSP + 'не' + NBSP + 'можем принять заявку');
    if (!consent.checked) problems.push(consent);

    if (focusFirst && problems.length) problems[0].focus();
    return problems.length === 0;
  };

  /* Дата и время по Омску (UTC+6): «3 декабря 2026, 14:05» */
  var omskNow = function () {
    var parts = {};
    new Intl.DateTimeFormat('ru-RU', {
      timeZone: 'Asia/Omsk', day: 'numeric', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date()).forEach(function (p) { parts[p.type] = p.value; });
    return parts.day + NBSP + parts.month + ' ' + parts.year + ', ' + parts.hour + ':' + parts.minute;
  };

  /* ---------- Выбор дня и времени (пачка 4) ----------
     Ближайшие 7 дней работы клиники по времени Омска. Время — шаг 30 минут:
     в будни 8:00–19:00, в субботу и воскресенье 9:00–14:00 (последнее время записи
     с учётом первого визита около 40 минут, copy/интервью.md §14). Сегодня показываем
     только время не раньше чем через 30 минут; если его не осталось, дня «Сегодня» нет.
     Время не бронируется: администратор перезванивает и подтверждает. */

  var WEEKDAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
  var WEEKDAYS_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  var MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля',
    'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  var HOURS = { weekday: [8 * 60, 19 * 60], weekend: [9 * 60, 14 * 60] };
  var STEP = 30;
  var LEAD = 30;
  var DAYS_SHOWN = 7;

  var dayBox = form.querySelector('[data-slot-day]');
  var timeBox = form.querySelector('[data-slot-time]');
  var todayHint = form.querySelector('[data-slot-today]');
  var days = [];

  var omskToday = function () {
    var parts = {};
    new Intl.DateTimeFormat('ru-RU', {
      timeZone: 'Asia/Omsk', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date()).forEach(function (p) { parts[p.type] = p.value; });
    return { y: +parts.year, m: +parts.month, d: +parts.day, minutes: +parts.hour * 60 + +parts.minute };
  };

  var timeText = function (minutes) {
    return Math.floor(minutes / 60) + ':' + ('0' + minutes % 60).slice(-2);
  };

  var buildDays = function () {
    var now = omskToday();
    var list = [];
    for (var i = 0; list.length < DAYS_SHOWN && i <= DAYS_SHOWN; i++) {
      var date = new Date(Date.UTC(now.y, now.m - 1, now.d + i));
      var wd = date.getUTCDay();
      var hours = (wd === 0 || wd === 6) ? HOURS.weekend : HOURS.weekday;
      var slots = [];
      for (var t = hours[0]; t <= hours[1]; t += STEP) {
        if (i === 0 && t < now.minutes + LEAD) continue;
        slots.push(timeText(t));
      }
      if (!slots.length) continue;
      var dateText = date.getUTCDate() + NBSP + MONTHS[date.getUTCMonth()];
      var full = WEEKDAYS[wd] + ', ' + dateText;
      var label = i === 0 ? 'Сегодня' : i === 1 ? 'Завтра' : WEEKDAYS_SHORT[wd] + ', ' + dateText;
      list.push({
        value: date.toISOString().slice(0, 10),
        label: label,
        full: full,
        spoken: i < 2 ? label + ', ' + full : full,
        today: i === 0,
        slots: slots
      });
    }
    return list;
  };

  var makeSlot = function (name, value, text, spoken) {
    var label = document.createElement('label');
    label.className = 'slot';
    var input = document.createElement('input');
    input.className = 'slot__input';
    input.type = 'radio';
    input.name = name;
    input.value = value;
    if (spoken) input.setAttribute('aria-label', spoken);
    var span = document.createElement('span');
    span.className = 'slot__label';
    span.textContent = text;
    label.appendChild(input);
    label.appendChild(span);
    return label;
  };

  var findDay = function (value) {
    for (var i = 0; i < days.length; i++) if (days[i].value === value) return days[i];
    return null;
  };

  var renderTimes = function (day) {
    var box = timeBox.querySelector('[data-slot-options]');
    var checked = form.querySelector('input[name="time"]:checked');
    var keep = checked ? checked.value : null;
    box.textContent = '';
    day.slots.forEach(function (time) {
      var slot = makeSlot('time', time, time);
      if (time === keep) slot.firstChild.checked = true;
      box.appendChild(slot);
    });
    timeBox.hidden = false;
    todayHint.hidden = !day.today;
  };

  if (dayBox && timeBox && todayHint) {
    days = buildDays();
    var dayOptions = dayBox.querySelector('[data-slot-options]');
    days.forEach(function (day) {
      dayOptions.appendChild(makeSlot('day', day.value, day.label, day.spoken));
    });
    dayBox.addEventListener('change', function (event) {
      var day = findDay(event.target.value);
      if (day) renderTimes(day);
    });
    dayBox.hidden = days.length === 0;
  }

  var chosenText = function () {
    var dayInput = form.querySelector('input[name="day"]:checked');
    var day = dayInput ? findDay(dayInput.value) : null;
    if (!day) return 'день и' + NBSP + 'время не' + NBSP + 'выбраны';
    var time = form.querySelector('input[name="time"]:checked');
    return day.full + ', ' + (time ? time.value : 'время не' + NBSP + 'выбрано');
  };

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    submitted = true;
    if (!validate(true)) return;
    /* Поле-ловушка заполнено — скорее бот, но бывает и автозаполнение браузера.
       Человек видит тот же результат; на боевом send.php такая заявка не пересылается,
       а отвечает «успехом» (_заготовки/send.php). */

    preview.querySelector('[data-preview-name]').textContent = form.elements.name.value.trim();
    preview.querySelector('[data-preview-phone]').textContent = phone.value;
    preview.querySelector('[data-preview-time]').textContent = chosenText();
    preview.querySelector('[data-preview-date]').textContent = omskNow();

    form.hidden = true;
    preview.hidden = false;
    preview.focus();
  });
})();
