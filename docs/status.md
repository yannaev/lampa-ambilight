# Текущий статус проекта

Обновлено: 2026-12-08. Источник истины для продолжения работы в новом чате.

## Следующий шаг

Проверить **v0.3.5** на LG, прежде всего исходную чёткость фильма. Предыдущий плагин отключить, перезапустить Lampa и установить:

https://yannaev.github.io/lampa-ambilight/quality-v035.js?v=0.3.5

Тест: 30 с baseline, 15 с aspect-only, 300 с capture 15 FPS, 30 с release с сохранением пропорций. Сравнить одну детализированную сцену в независимых сеансах (чистый запуск без плагина и запуск с захватом), поскольку эффект texImage2D может сохраняться после освобождения контекста. Сфотографировать финальный лог и сообщить визуальную оценку, рывки, FPS и P95. Счётчики dropped frames могут отсутствовать; FPS может включать повторные кадры. Код v0.3.5 опубликован, результат теста ещё не получен.

## Подтверждённые наблюдения

| Версия | Результат |
|---|---|
| 0.1.0 | Canvas2D возвращал чёрный кадр без SecurityError; видео 1920×800 |
| 0.2.0 | WebGL получил реальный кадр, Canvas2D чёрный, WebCodecs недоступен |
| 0.3.0 | Бенчмарк: 128×72 при 15 FPS достиг 15 FPS, среднее 23,8 мс, P95 33,9 мс; отмечено ухудшение картинки и растяжение; перезапуск без плагина восстановил пропорции |
| 0.3.2 | Изолированный тест: CSS box 1920×1080, video 1920×800, object-fit contain; пользователь заметил растяжение около B2, сохранялось после release |
| 0.3.3 | По наблюдению владельца, растяжение начинается при B1 (первая загрузка видеотекстуры); G (явные размеры) восстанавливает пропорции, H (возврат CSS) снова растягивает |
| 0.3.4 | Виртуальная лента меняла цвета, фильм сохранял пропорции; примерно 4,8 FPS при цели 5 и 11,6 при цели 15; средние 37,1 и 32,0 мс соответственно по предыдущей интерпретации диагностического фото. Чёткость не подтверждена |
| 0.3.5 | Реализован длительный тест без DOM-ленты; аппаратный результат ожидается |

Цифры отражают ранее обсуждённые тесты, а не независимую повторную проверку. Исходные фотографии диагностических экранов не архивированы в репозитории.

## Решения

- LG 43″, GLEDOPTO GL-C-016WL-D, BTF-LIGHTING SK6812 RGBW 12V 60 LED/m NW IP30, около 2,6–2,8 м, закрытый БП 12 В 6 А. Покупка/монтаж не подтверждены.
- Питание и ограничения: [hardware-power.md](hardware-power.md).
- Декоративные режимы, закат, потепление к полуночи, Apple Home: [lighting-modes.md](lighting-modes.md). Значения яркости и времени пока не утверждены.
- Основная архитектура: TV WebGL; резервная: OpenWrt FFmpeg. [architecture.md](architecture.md).

## Roadmap

- [x] Захват реальных кадров WebGL на одном LG.
- [x] Бенчмарк захвата и виртуальные RGB-зоны.
- [x] Локализация растяжения и предварительная коррекция пропорций.
- [ ] Проверка v0.3.5: качество, плавность, стабильные около 15 FPS.
- [ ] Измерение периметра, покупка и безопасная сборка, WLED setup.
- [ ] Реализация WebSocket + Go bridge + DDP, тест физической ленты.
- [ ] Калибровка порядка LED, цвета/белого, яркости, задержки.
- [ ] Настройки Lampa, пресеты, расписания и Apple Home.
- [ ] FFmpeg fallback только при необходимости.

На данный момент нет реализованного Go bridge, сетевого протокола, DDP-передачи, автоматизаций или интеграции Apple Home. Не выдавать планы за готовые функции.

## Update: v0.3.5 hardware test completed (2026-12-08)

This update supersedes earlier pending-test status above. Photo of final diagnostic reports source 3832×1600, box 1920×802, object-fit contain; B capture 14.4 FPS, mean 25.6 ms, P95 38.6 ms, maximum RGB 255, drops n/a. Owner confirms correct aspect ratio but reports apparent contrast/black-level change and loss of shadow detail. Visual observation is subjective; no paired reference measurement. Exact onset stage and whether release reverses color change remain unknown. Performance target nearly met, image-quality gate not passed. Do not proceed to production TV capture until resolved. Next: isolate whether aspect-only or first video texture upload triggers tonal change, whether it persists after release, and compare SDR vs HDR with identical scenes and settings. Possible color-range/HDR/compositor changes are hypotheses, not established causes. If unavoidable, evaluate separate FFmpeg decode on OpenWrt. Do not compensate by changing television picture settings.

### Повторная проверка v0.3.5
Владелец повторил тест и однозначно подтвердил: изменение контраста и потеря деталей в тенях начинаются на этапе B (захват), не на этапе A (коррекция пропорций). Регрессия визуально воспроизводима. Конкретная WebGL-операция и обратимость изменения пока не установлены. Следующий диагностический шаг: проверить одиночную загрузку видеотекстуры и освобождение ресурсов; можно повторно использовать isolation-v033.js, учитывая известное растяжение до этапа G.

### v0.3.6 — следующий тест (заменяет предложенный повтор v0.3.3)
https://yannaev.github.io/lampa-ambilight/contrast-v036.js?v=0.3.6
По просьбе владельца все семь стадий по 15 секунд (105 секунд активного воспроизведения): 0 baseline, A aspect only, B context only, C one video upload (texture allocation/configuration + texImage2D(video)), D one draw/readback без повторной загрузки, E capture 15 FPS, F release keep aspect. Стадии накопительные, асинхронные эффекты возможны. Коррекция геометрии сохраняется до окончания/смены видео; отключить плагин и перезапустить для чистого сравнения. Отметить первую стадию изменения контраста и восстановление/невосстановление на F. Проверен синтаксис JavaScript через компиляцию Function, не runtime на LG. Commit ae3c66e. Результат ожидается.
