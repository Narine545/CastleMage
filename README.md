# Ночной придел

Небольшой браузерный walking simulator на Babylon.js. Один зал: звёздное небо за витражами, свечи, армиллярная сфера и раскрытый фолиант.

```sh
npm ci
npm run dev
npm run build
```

- **WASD / стрелки** — движение; **мышь** — осмотр. Esc освобождает курсор; щелчок по сцене снова захватывает его.
- **E** рядом с фолиантом — прочитать запись. На сенсорном экране: перетаскивание для осмотра, кнопка ↑ для ходьбы, двойное касание для чтения.
- Звук включается кнопкой в нижнем углу. Дрон синтезируется через Web Audio; сетевых запросов за текстурами, моделями или аудио нет.

Архитектурный референс: [клуатр Глостерского собора](https://gloucestercathedral.org.uk/news/gloucester-cathedral-begins-long-term-conservation-of-world-famous-cloister). Зал вымышленный; геометрия, текстуры с пиксельной фильтрацией и цветные пятна от витражей генерируются в браузере.

Ретро-режим использует кадр 480×270, 15-битное квантование и упорядоченный дизеринг, но сохраняет перспективно-корректные UV. Каменные текстуры повторяются, а не растягиваются от границы атласа. За полупрозрачными витражами — единый небесный купол и два рельефных силуэта на разных расстояниях от зала.

## Источники и референсы

### Архитектура и атмосфера

- [Gloucester Cathedral — The Cloister Project](https://gloucestercathedral.org.uk/news/gloucester-cathedral-begins-long-term-conservation-of-world-famous-cloister): глостерский клуатр, веерные своды и резьба по камню. Главный архитектурный ориентир, не план для буквального воссоздания.
- [Tracing the Past — Gloucester Cathedral](https://www.tracingthepast.org.uk/2021/04/07/gloucester_history/): историческая справка о нервюрах, оконных переплётах и декоре собора.

Dungeon Synth и dark fantasy были жанровыми ориентирами. Палитру, атмосферный дрон, модели и текстуры сделал для этой сцены; материалы по ссылкам не использованы как игровые ассеты.

### Графика PlayStation

- [EH98 — How the PS1 look works in Godot 4](https://eh98.itch.io/psx-horror-pack-ps1-motel-cabin-rigged-monsters/devlog/1848201/how-the-ps1-look-works-in-godot-4-vertex-jitter-affine-textures-and-dithering): низкое разрешение, 4×4 Bayer-дизеринг, ограниченная палитра и фильтрация текстур.
- [Daniel Ilett — PlayStation 1 Affine Texture Mapping in Shader Code](https://danielilett.com/2021-11-06-tut5-21-ps1-affine-textures/): разбор аффинной интерполяции UV. Эффект пробовали, но убрали из текущей версии, чтобы кладка не деформировалась при движении.
