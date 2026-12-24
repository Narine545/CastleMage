# Реестр локаций

Сгенерировано: `npm run world:map`. Редактировать [источник](../src/world/locationRegistry.js), не таблицу.

X/Z — интервалы проектного контура; ΔX × ΔZ — его габарит, а не площадь. Y пола — диапазон уровней; верх — максимальная отметка, не сплошной потолок. «—» означает открытое пространство или отсутствие измеренного потолка.

## Верхние этажи

[План](maps/upper.svg)

| № | Локация / ID | X | Z | ΔX × ΔZ | Y пола | Верх Y | Источник |
|---:|---|---:|---:|---:|---:|---:|---|
| 1 | Западная и южная антресоли / `mezzanine` | -5.00…5.00 | -8.10…8.10 | 10.00 × 16.20 | 4.35 | 11.20 | config.js / buildHall.js |
| 2 | Купол оранжереи / `cupola` | -2.75…2.75 | -24.95…-19.45 | 5.50 × 5.50 | 9.10 | 11.25 | buildConservatory.js |
| 3 | Западный подъём / `west-ramp` | -20.22…-15.42 | -13.66…-10.74 | 4.80 × 2.92 | 0.00…2.16 | 6.90 | buildGreatHall.js |
| 4 | Верхние сени / `west-landing` | -23.42…-20.22 | -15.00…-9.40 | 3.20 × 5.60 | 2.16 | 8.66 | buildGreatHall.js |
| 5 | Королевский портал / `royal-portal` | -24.32…-23.42 | -14.10…-10.30 | 0.90 × 3.80 | 2.16 | 8.01 | buildGreatHall.js |
| 6 | Галерея Герольдов и парадная лестница / `herald-terrace` | -32.32…-24.32 | -21.20…-3.20 | 8.00 × 18.00 | 0.00…2.16 | 16.80 | buildGreatHall.js |

## Основной этаж

[План](maps/main.svg)

| № | Локация / ID | X | Z | ΔX × ΔZ | Y пола | Верх Y | Источник |
|---:|---|---:|---:|---:|---:|---:|---|
| 1 | Неф Ночного придела / `nave` | -5.00…5.00 | -8.10…8.10 | 10.00 × 16.20 | 0.00 | 11.20 | config.js / buildHall.js |
| 2 | Апсида и ступени алтаря / `apse` | -5.00…5.00 | 8.10…11.70 | 10.00 × 3.60 | 0.00…0.48 | 10.55 | config.js / buildHall.js |
| 3 | Тамбур нефа / `vestibule` | -1.56…1.56 | -10.20…-8.10 | 3.12 × 2.10 | 0.00 | 4.83 | buildCorridor.js |
| 4 | Галерея сводов / `corridor` | -14.80…14.80 | -14.20…-10.20 | 29.60 × 4.00 | 0.00 | 7.00 | buildCorridor.js |
| 5 | Портал оранжереи / `conservatory-throat` | -1.52…1.52 | -15.40…-14.20 | 3.04 × 1.20 | 0.00 | 4.83 | buildCorridor.js |
| 6 | Лунная оранжерея / `conservatory` | -7.40…7.40 | -29.00…-15.40 | 14.80 × 13.60 | 0.00 | 9.10 | buildConservatory.js |
| 7 | Тайный проход за шкафом / `scriptorium-door` | -6.50…-5.00 | 4.45…6.25 | 1.50 × 1.80 | 0.00 | 3.20 | scriptoriumState.js |
| 8 | Скрипторий и запечатанный архив / `scriptorium` | -13.20…-6.50 | 2.10…8.60 | 6.70 × 6.50 | 0.00 | 5.80 | scriptoriumState.js / buildScriptorium.js |
| 9 | Великий зал Пепла и Клятв / `great-hall` | -55.52…-24.32 | -21.20…-3.20 | 31.20 × 18.00 | 0.00…2.16 | 16.80 | buildGreatHall.js |
| 10 | Восточные сени / `east-portal` | 14.80…16.40 | -13.66…-10.74 | 1.60 × 2.92 | 0.00 | 4.74 | buildCorridor.js / buildObservatory.js |
| 11 | Портал Башни Затмений / `observatory-entry` | 32.40…33.79 | -13.58…-10.82 | 1.39 × 2.76 | 0.00 | 4.74 | buildObservatory.js |
| 12 | Башня Затмений / `observatory` | 33.79…45.81 | -18.21…-6.19 | 12.02 × 12.02 | 0.00…0.28 | 15.00 | buildObservatory.js |

## Дворы и открытые переходы

[План](maps/court.svg)

| № | Локация / ID | X | Z | ΔX × ΔZ | Y пола | Верх Y | Источник |
|---:|---|---:|---:|---:|---:|---:|---|
| 1 | Вход в клуатр / `cloister-entry` | -9.00…-7.40 | -23.58…-20.82 | 1.60 × 2.76 | 0.00 | 4.01 | cloisterState.js |
| 2 | Аркады клуатра / `cloister-walk` | -21.80…-9.00 | -27.80…-16.60 | 12.80 × 11.20 | 0.00 | 4.38 | cloisterState.js |
| 3 | Сад клуатра / `garth` | -19.55…-11.25 | -25.55…-18.85 | 8.30 × 6.70 | 0.00 | — | cloisterState.js |
| 4 | Северная смотровая лоджия / `loggia` | 19.72…25.08 | -10.45…-5.28 | 5.36 × 5.17 | 0.16…0.48 | 6.21 | castle/loggiaPlan.js |
| 5 | Виадук Шепчущих Ветров / `viaduct` | 16.40…32.40 | -13.95…-10.45 | 16.00 × 3.50 | 0.00 | — | buildObservatory.js |
| 6 | Двор некрополя / `necro-court` | 12.70…35.30 | -46.80…-29.85 | 22.60 × 16.95 | -7.20 | — | necropolisState.js / buildNecropolis.js |
| 7 | Навес погребального колокола / `bell-shrine` | 29.14…32.46 | -38.62…-36.98 | 3.32 × 1.64 | -7.20 | -2.91 | necropolisState.js / buildNecropolis.js |

## Нижние помещения

[План](maps/lower.svg)

| № | Локация / ID | X | Z | ΔX × ΔZ | Y пола | Верх Y | Источник |
|---:|---|---:|---:|---:|---:|---:|---|
| 1 | Спуск в усыпальницу / `crypt-stair-a` | -48.01…-44.31 | -3.20…4.00 | 3.70 × 7.20 | -3.24…0.00 | 5.10 | buildGreatHall.js |
| 2 | Площадка усыпальницы / `crypt-landing` | -48.76…-43.56 | 4.00…7.60 | 5.20 × 3.60 | -3.24 | 1.86 | buildGreatHall.js |
| 3 | Нижний марш усыпальницы / `crypt-stair-b` | -48.01…-44.31 | 7.60…16.40 | 3.70 × 8.80 | -7.20…-3.24 | 1.86 | buildGreatHall.js |
| 4 | Тамбур усыпальницы / `crypt-vestibule` | -48.56…-43.76 | 16.40…20.00 | 4.80 × 3.60 | -7.20 | -2.10 | buildGreatHall.js |
| 5 | Нижняя усыпальница кастелянов / `castellan-crypt` | -52.96…-39.36 | 20.00…34.00 | 13.60 × 14.00 | -7.20 | -1.20 | buildGreatHall.js |
| 6 | Запечатанная ниша за воротами / `catacomb-alcove` | -48.06…-44.26 | 34.00…38.50 | 3.80 × 4.50 | -7.20 | -2.20 | buildGreatHall.js |
| 7 | Два марша и площадка некрополя / `necro-stairs` | 21.10…28.80 | -29.85…-13.95 | 7.70 × 15.90 | -7.20…0.00 | — | necropolisState.js / buildNecropolis.js |
| 8 | Боковые галереи некрополя / `necro-arcades` | 8.00…40.00 | -46.80…-29.85 | 32.00 × 16.95 | -7.20 | -3.33 | necropolisState.js / buildNecropolis.js |
| 9 | Крипта некрополя · пролёт 1 / `necro-vault-1` | 8.98…12.82 | -57.00…-46.80 | 3.84 × 10.20 | -7.20 | -2.80 | necropolisState.js / buildNecropolis.js |
| 10 | Крипта некрополя · пролёт 2 / `necro-vault-2` | 14.45…19.75 | -57.00…-46.80 | 5.30 × 10.20 | -7.20 | -2.55 | necropolisState.js / buildNecropolis.js |
| 11 | Крипта некрополя · пролёт 3 / `necro-vault-3` | 20.75…27.25 | -57.00…-46.80 | 6.50 × 10.20 | -7.20 | -1.80 | necropolisState.js / buildNecropolis.js |
| 12 | Крипта некрополя · пролёт 4 / `necro-vault-4` | 28.25…33.55 | -57.00…-46.80 | 5.30 × 10.20 | -7.20 | -2.55 | necropolisState.js / buildNecropolis.js |
| 13 | Крипта некрополя · пролёт 5 / `necro-vault-5` | 35.18…39.02 | -57.00…-46.80 | 3.84 × 10.20 | -7.20 | -2.80 | necropolisState.js / buildNecropolis.js |

## Подземные уровни

[План](maps/deep.svg)

| № | Локация / ID | X | Z | ΔX × ΔZ | Y пола | Верх Y | Источник |
|---:|---|---:|---:|---:|---:|---:|---|
| 1 | Шахта колодца / `well` | -15.99…-14.81 | -22.79…-21.61 | 1.18 × 1.18 | -4.78 | 0.80 | buildCloisterWell.js / cloisterState.js |
| 2 | Спуск к противовесам / `machine-tunnel` | -47.81…-44.51 | -34.30…-21.20 | 3.30 × 13.10 | -2.16…0.00 | 5.00 | counterweightState.js / buildCounterweightTunnel.js |
| 3 | Палата противовесов / `machine-room` | -53.06…-39.26 | -56.20…-34.30 | 13.80 × 21.90 | -11.06…-2.16 | 7.04 | counterweightState.js / buildCounterweight.js |
| 4 | Шахта первого подъёмника / `machine-lift` | -50.06…-42.26 | -54.72…-52.80 | 7.80 × 1.92 | -11.06…-6.36 | 7.04 | counterweightState.js / buildCounterweight.js |
| 5 | Служебный дверной проём / `service-door` | -47.09…-45.23 | -57.16…-56.20 | 1.86 × 0.96 | -11.06 | -8.64 | counterweightService.js / counterweightUtilityGallery.js |
| 6 | Клапанный тамбур / `service-1` | -47.62…-44.70 | -62.60…-57.16 | 2.92 × 5.44 | -11.06 | -7.94 | counterweightService.js / counterweightUtilityGallery.js |
| 7 | Смотровая решётка и вентиль / `service-2` | -44.70…-40.38 | -62.60…-59.66 | 4.32 × 2.94 | -11.06 | -7.94 | counterweightService.js / counterweightUtilityGallery.js |
| 8 | Галерея магистралей / `service-3` | -40.38…-22.96 | -62.60…-58.60 | 17.42 × 4.00 | -11.06 | -7.94 | counterweightService.js / counterweightUtilityGallery.js |
| 9 | Цистерна и насосная / `service-4` | -35.36…-22.96 | -66.24…-62.60 | 12.40 × 3.64 | -11.06 | -7.94 | counterweightService.js / counterweightUtilityGallery.js |
| 10 | Восточный трубный ход / `service-5` | -26.68…-22.96 | -73.20…-66.24 | 3.72 × 6.96 | -11.06 | -7.94 | counterweightService.js / counterweightUtilityGallery.js |
| 11 | Южная обратная галерея / `service-6` | -47.62…-26.68 | -73.20…-69.60 | 20.94 × 3.60 | -11.06 | -7.94 | counterweightService.js / counterweightUtilityGallery.js |
| 12 | Западная обратная галерея / `service-7` | -47.62…-44.70 | -69.60…-62.60 | 2.92 × 7.00 | -11.06 | -7.94 | counterweightService.js / counterweightUtilityGallery.js |
| 13 | Чаша цистерны / `cistern` | -34.96…-30.59 | -65.94…-63.30 | 4.37 × 2.64 | -12.52 | -10.78 | counterweightService.js / counterweightUtilityGallery.js |
| 14 | Шахта под решёткой / `service-hatch` | -43.42…-42.06 | -61.87…-60.66 | 1.36 × 1.21 | -12.26 | -11.06 | counterweightService.js / counterweightUtilityGallery.js |
| 15 | Прямой туннель к гроту / `grotto-approach` | -22.96…-14.96 | -61.08…-58.76 | 8.00 × 2.32 | -11.06 | -7.94 | grottoState.js / buildCrystalGrotto.js |
| 16 | Каменная лестница к шахте / `grotto-incline` | -14.96…-7.96 | -61.08…-58.76 | 7.00 × 2.32 | -14.31…-11.06 | -7.94 | grottoState.js / buildCrystalGrotto.js |
| 17 | Помещение подъёмника / `grotto-landing` | -7.96…-2.96 | -62.37…-57.47 | 5.00 × 4.90 | -14.31 | -10.01 | grottoState.js / buildCrystalGrotto.js |
| 18 | Шахта подъёмника грота / `grotto-shaft` | -2.96…1.04 | -61.47…-58.37 | 4.00 × 3.10 | -26.31…-14.31 | -10.01 | grottoState.js / buildCrystalGrotto.js |
| 19 | Грот преломлений / `grotto` | 1.04…42.06 | -75.28…-43.53 | 41.02 × 31.75 | -26.76…-25.85 | -13.29 | grottoState.js / buildCrystalGrotto.js |
| 20 | Серебряное озеро / `silver-lake` | 8.54…35.22 | -68.55…-50.79 | 26.68 × 17.75 | -26.98 | -26.98 | grottoState.js / buildCrystalGrotto.js |
| 21 | Мост и обсерватория на озере / `lake-platform` | 5.54…24.67 | -63.55…-56.29 | 19.13 × 7.26 | -26.33…-26.27 | -19.41 | grottoState.js / buildCrystalGrotto.js |

## Внешнее окружение

[План](maps/outside.svg)

| № | Локация / ID | X | Z | ΔX × ΔZ | Y пола | Верх Y | Источник |
|---:|---|---:|---:|---:|---:|---:|---|
| 1 | Верхний замок / `high-ward` | -39.00…49.00 | 28.00…116.00 | 88.00 × 88.00 | -29.40 | 47.60 | exteriorState.js / castle/upperWard.js |
| 2 | Западная звонница / `bell-ward` | -90.70…-31.30 | -138.70…-79.30 | 59.40 × 59.40 | -27.80 | 27.10 | exteriorState.js / castle/upperWard.js |
| 3 | Восточная застава / `east-watch` | 61.76…100.24 | -11.24…27.24 | 38.48 × 38.48 | -25.68 | 18.72 | exteriorState.js / castle/upperWard.js |
| 4 | Горный пояс 1 / `ridge-1` | -185.66…188.63 | -237.95…204.17 | 374.29 × 442.12 | -45.00 | 61.00 | castle/mountains.js |
| 5 | Горный пояс 2 / `ridge-2` | -147.48…140.63 | -190.87…156.17 | 288.11 × 347.04 | -45.00 | 24.00 | castle/mountains.js |
| 6 | Восточный утёс и его отроги / `eastern-needle` | 30.00…180.00 | 72.00…222.00 | 150.00 × 150.00 | -21.00 | 62.00 | castle/mountains.js |
