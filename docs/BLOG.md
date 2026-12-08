# Публикация статей Tyter

Храните публикации в папке `src/articles` основного репозитория GitHub. Например, `my-article.ru.md` откроется по адресу `/blog/my-article/`. Английский перевод назовите `my-article.en.md`. Если перевода нет, читатель увидит доступную версию.

~~~markdown
---
title: Заголовок статьи
category: tutorials
date: 2026-12-07
summary: Короткая аннотация для главной и блога.
---

## Первый раздел

Текст статьи в Markdown. Поддерживаются **выделение**, ссылки, списки и изображения.
~~~

Категории — `format`, `workflow`, `cinema`, `tutorials`, `documentation` и `release-notes`. Указывайте дату в формате ГГГГ-ММ-ДД, чтобы новые статьи появлялись выше. Обложку можно указать строкой `cover: /brand/my-cover.webp` и положить изображение в `public/brand`.

После слияния изменений GitHub Actions соберёт каталог, страницы статей и sitemap. После успешного деплоя обновите главную. Она запрашивает свежий каталог и показывает до трёх последних публикаций. Полный список доступен по `/blog/`.

Для вычитки русскоязычных Markdown-статей используй установленный навык `shelter-humanizer-ru`. Сохраняй авторский голос, факты, оговорки, ссылки и структуру Markdown. [Shelter Humanizer RU](https://github.com/IT-Shelter-Labs/Shelter-Humanizer/tree/main/skills/shelter-humanizer-ru)

Интерактивные обложки текущих трёх статей привязаны к slug в `src/blog-cover-art.js`. Геометрия использует MIT-версию [Anatomy](https://github.com/wheresryan22/anatomy/tree/1482e8469b0a9e0d8cc18ea2740a01423d29ae80/kit).

Видео для репоста главной и его JPG-постер лежат в `public/brand/`. Для пересборки используй `python scripts/render-social-cover.py` с Pillow и imageio-ffmpeg. Сборки сайта берут готовые медиафайлы из репозитория.
