# Lampa Ambilight

Экспериментальный Ambilight для LG webOS / Lampa без root и внешнего HDMI-захвата. Основной путь — обработка видеокадров WebGL на телевизоре, целевые 15 FPS, затем OpenWrt Bridge и WLED. Качество исходного изображения имеет приоритет.

**Текущая версия: v0.4.2 — диагностический тест второго декодера.** Прямой захват отображаемого видео (texImage2D) даёт реальные цвета, но меняет контраст; остальные проверенные браузерные пути не меняют картинку, но дают нулевые RGB. Подробности в docs/status.md. Физическая подсветка, сетевой bridge и Apple Home пока не реализованы/не испытаны.

## Начало работы / передача другому агенту

- [AGENTS.md](AGENTS.md) — обязательный контекст и правила разработки.
- [docs/status.md](docs/status.md) — текущий статус, история наблюдений, следующий шаг и roadmap.
- [docs/architecture.md](docs/architecture.md) — архитектура и резервный план.
- [docs/hardware-power.md](docs/hardware-power.md) — оборудование, расчёт питания, ограничения.
- [docs/lighting-modes.md](docs/lighting-modes.md) — будущие режимы, расписание, Apple Home.
- [CHANGELOG.md](CHANGELOG.md) — история версий.
- [CLAUDE.md](CLAUDE.md) и [.github/copilot-instructions.md](.github/copilot-instructions.md) — инструкции для соответствующих агентов.

## Текущий тест на телевизоре

Отключить предыдущий плагин, перезапустить Lampa и добавить:

```text
https://yannaev.github.io/lampa-ambilight/dual-video-v042.js?v=0.4.2
```

Этапы: 10 с baseline, 20 с второй скрытый декодер того же источника, 15 с захват 5 FPS, 30 с захват 15 FPS, 10 с release. Основное видео не изменяется; захват идёт только из второго элемента. Наблюдать контраст, чёрный кадр или рывки основного видео и сравнить миниатюру в панели с фильмом. Сфотографировать итоговый лог. В случае проблем отключить плагин и перезапустить Lampa.

## Разработка

Диагностика — standalone JavaScript без сборки и внешних зависимостей. GitHub Pages публикует файлы из корня main. Исторические версии сохранены под отдельными именами, за исключением ранних итераций ambilight.js и isolation.js, для которых следует использовать историю Git. Проверка синтаксиса локально: `node --check quality-v035.js`. Реальный webOS требует отдельного теста. Go bridge пока не существует; не нужно поднимать фиктивное окружение для него.

## Архив инструкций экспериментов

Следующие разделы сохранены как исторические инструкции; они описывают состояние на момент публикации соответствующих версий, а не актуальный статус. Актуальные наблюдения находятся в docs/status.md. URL с query-параметром не закрепляет версию содержимого GitHub Pages: isolation.js сейчас содержит v0.3.2, а не v0.3.1.

Experimental WebGL video capture and performance benchmark for Lampa on LG webOS. Version 0.3.0.

### Installation

Enable GitHub Pages from main / root. Remove the previous extension, add the following URL in Lampa, and restart:

https://yannaev.github.io/lampa-ambilight/ambilight.js?v=0.3.0

### Benchmark

Play a continuous, bright, moving non-DRM video for about three minutes. The test automatically runs a 10-second baseline without capture, 18 eight-second WebGL capture stages (64×36, 32×18 and 128×72 at 5, 10, 15, 25, 30 and 60 target FPS), and a final 10-second baseline. Playback interruption during a stage resets the benchmark. Capture stops on completion or error.

Each stage reports target/actual capture FPS, mean and p95 processing time in milliseconds, dropped/total playback counter deltas if exposed by the browser, and maximum sampled LED channel intensity. Live metrics include CPU-observed upload, draw, readback and color processing durations. WebGL calls can be asynchronous, so these are not isolated GPU timings. Actual capture FPS may include repeated source frames. The benchmark computes 200 perimeter RGB zones, but does not transmit them. No network bridge or hardware is needed.

Take a photograph of the completed result table. Reload the app to rerun. Disable/remove the extension and restart to remove the panel.

WebGL capture was demonstrated on one LG television with v0.2.0; this benchmark has not yet been validated on that hardware. No claim is made about other webOS versions, DRM content, end-to-end LED latency, or sustained thermal performance.

MIT license.

### Video quality isolation experiment (v0.3.1)

Disable all earlier Ambilight extensions and restart Lampa. Add:

https://yannaev.github.io/lampa-ambilight/isolation.js?v=0.3.1

Play a continuous bright non-DRM widescreen film with known aspect ratio. Observe the actual film, not just the diagnostic text. The 130-second experiment progresses through a baseline, detached WebGL context creation, one texture upload, one capture/readback (including another upload), continuous capture at 1/5/15 FPS, and resource deletion with explicit context-loss request when supported. No canvas is attached to the DOM and no player CSS is changed. Stages are cumulative until release; a persistent effect from an earlier stage may carry forward. The panel reports video dimensions, CSS box dimensions, object-fit, RGB maximum, sample count and mean capture duration. Unchanged DOM geometry does not establish unchanged hardware video output. Note the first stage where aspect ratio, black bars, sharpness or playback changes, and whether release restores quality. Stop playback or remove the extension and restart if quality deteriorates. The experiment is not yet validated on LG hardware. No data are transmitted.

### WebGL operation isolation (v0.3.3)

Disable previous diagnostic plugins, restart Lampa and install:

https://yannaev.github.io/lampa-ambilight/isolation-v033.js?v=0.3.3

This experiment splits the previously failing B2 stage into second video texture upload, shader/FBO setup, draw, finish and readback. Each operation is cumulative, so asynchronous GPU work may become observable in a later stage. It then releases resources and temporarily attempts explicit aspect-preserving video element dimensions, restoring modified inline CSS properties at the end or on interruption. The CSS experiment is not a guaranteed fix for hardware compositor behavior or image quality. Observe the first stage where black bars or sharpness change and whether F/G/H recover them. The diagnostic requires no WLED or backend. Runtime behavior on LG remains unverified. If necessary remove the extension and restart playback. TV-side processing remains the preferred architecture; independent decoding beside TorrServer on OpenWrt is a fallback, not implemented.

### Sustained aspect correction experiment (v0.3.4)

Disable previous diagnostics and restart Lampa. Install:

https://yannaev.github.io/lampa-ambilight/aspect-v034.js?v=0.3.4

The 170-second test measures baseline playback, explicit aspect correction before video texture upload, capture at 5 and 15 target FPS, release while retaining geometry, then restoration of original CSS. It renders a diagnostic virtual perimeter of 200 smoothed RGB zones in a small panel. Capture uses a detached 64×36 WebGL framebuffer; no data are transmitted. Observe sharpness and black bars especially during stages B and C. Stage E may reproduce stretching after restoring CSS; restart playback with the extension disabled if necessary. Geometry checks verify DOM bounds, not hardware output quality. Resolution changes trigger recalculation. The implementation is experimental and has not been runtime-tested on LG. The virtual LED preview adds rendering overhead, and physical LED latency is not measured. Server decoding remains a fallback.

### Low-overhead quality benchmark (v0.3.5)

Disable previous diagnostic plugins and restart Lampa. Install:

https://yannaev.github.io/lampa-ambilight/quality-v035.js?v=0.3.5

Stages: 30 seconds baseline, 15 seconds explicit aspect correction, 300 seconds capture at target 15 FPS, 30 seconds released WebGL with corrected aspect retained. The corrected geometry remains until playback ends or the source changes, or the page is hidden. Restart playback with the extension disabled for a clean comparison. Capture uses a detached 64×36 framebuffer and 200 RGB zones with smoothing in typed arrays, without a DOM LED preview. Geometry is checked once per second; reported frame time includes color processing. The diagnostic reports mean/P95 processing time, actual capture FPS, and playback drops when counters are usable. FPS may include repeated source frames. Buffering and pauses suspend the experiment. No network transmission, WLED integration, or server decoding is implemented. Compare the same detailed scene in independent playback sessions; correct DOM geometry does not establish unchanged hardware image quality. This version has not yet been runtime-tested on LG.
