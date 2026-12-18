import { useEffect, useRef } from 'react';
import {
  IconBook, IconBrain, IconCompass, IconDots, IconFolder, IconHeart,
  IconLock, IconPalette, IconPhoto, IconSearch, IconSparkles, IconUser,
  IconUserQuestion, IconX, IconCircleCheck
} from '@tabler/icons-react';
import { useI18n } from './i18n.js';
import './guide.css';

export default function GuideDialog({ installed, onClose, onOpenAI, onOpenSettings, onOpenImport }) {
  const { t } = useI18n();
  const panel = useRef(null);

  const navItems = [
    {
      icon: IconPhoto,
      title: t('Галерея', 'Gallery'),
      text: t(
        'Основная лента всех подключённых артов. Здесь работают строка поиска сверху и правая панель «Фильтры / Информация / AI».',
        'Main contact sheet of all indexed artworks. Uses the top search bar and the right Filters / Info / AI panel.'
      )
    },
    {
      icon: IconHeart,
      title: t('Избранное', 'Favorites'),
      text: t(
        'Работы, отмеченные сердечком. При поиске дубликатов избранные версии сохраняются в приоритете.',
        'Artworks marked with a heart. Favorites are automatically preferred when reviewing duplicates.'
      )
    },
    {
      icon: IconCompass,
      title: 'Discover',
      text: t(
        'Поиск похожих работ по выбранному образцу. «По тегам» ищет схожие сюжеты и детали, «По рисовке» — похожую художественную манеру и сохранённые наборы рисовки.',
        'Find similar works from a reference image. By Tags matches scenes and details; By Art Style matches visual style and saved style sets.'
      )
    },
    {
      icon: IconUser,
      title: t('Персонажи', 'Characters'),
      text: t(
        'Каталог всех персонажей в библиотеке и обучаемых наборов образцов, по которым ARTIFACT находит того же героя на других артах.',
        'Directory of all characters in your library and trainable sample sets so ARTIFACT can spot the same character on new artworks.'
      )
    },
    {
      icon: IconUserQuestion,
      title: t('Без имени', 'Unnamed'),
      text: t(
        'Удобный разбор артов без указанного персонажа: автоматически собирает похожих в группы и подбирает кандидатов по уже известным героям. Имя ставится только после вашего подтверждения.',
        'Review queue for images without a character name: groups visually similar pieces and suggests known characters. Names are only applied after your confirmation.'
      )
    },
    {
      icon: IconFolder,
      title: t('Коллекции', 'Collections'),
      text: t(
        'Ручные подборки и «умные коллекции», которые сами собирают работы по сохранённым фильтрам или набору рисовки.',
        'Manual collections and smart collections that dynamically match saved filters or custom art style sets.'
      )
    }
  ];

  useEffect(() => {
    const dialog = panel.current;
    const previouslyFocused = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      previouslyFocused?.focus?.();
    };
  }, []);

  return (
    <dialog
      ref={panel}
      className="guide-dialog"
      aria-labelledby="guide-heading"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === panel.current) onClose();
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Escape') {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <header className="guide-head">
        <div className="guide-title-wrap">
          <span className="guide-badge"><IconBook size={15} /> {t('Гид по ARTIFACT', 'ARTIFACT Guide')}</span>
          <h2 id="guide-heading">{t('Как всё устроено', 'How everything works')}</h2>
        </div>
        <button autoFocus type="button" className="guide-close" aria-label={t('Закрыть гайд', 'Close guide')} onClick={onClose}>
          <IconX size={18} />
        </button>
      </header>

      <div className="guide-body">
        <section className="guide-card guide-highlight">
          <div className="guide-card-head">
            <IconDots size={20} />
            <h3>{t('Где лежат настройки и дополнительные инструменты', 'Where to find settings & tools')}</h3>
          </div>
          <p>{t(
            'Нажмите кнопку «Меню» (⋯) в правом верхнем углу окна — там собраны Импорт папок и приём с телефона, Настройки, AI-модели, Поиск по смыслу (CLIP), Разбор артов, Дубликаты, Приватное, а также сортировка, число колонок и массовый выбор карточек.',
            'Click the Menu (⋯) button in the top-right corner for Folder Import & Phone Intake, Settings, AI Models, Semantic Search (CLIP), Art Cleanup, Duplicates, Private Vault, plus sorting, grid density, and batch selection.'
          )}</p>
          <div className="guide-actions">
            <button type="button" onClick={() => { onClose(); onOpenImport(); }}>{t('Добавить папку', 'Add folder')}</button>
            <button type="button" onClick={() => { onClose(); onOpenSettings(); }}>{t('Открыть настройки', 'Open settings')}</button>
          </div>
        </section>

        <section className="guide-section">
          <h3>{t('Разделы нижней панели', 'Bottom bar sections')}</h3>
          <div className="guide-grid">
            {navItems.map(({ icon: Icon, title, text }) => (
              <article key={title} className="guide-item">
                <div className="guide-item-head">
                  <Icon size={18} />
                  <strong>{title}</strong>
                </div>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="guide-section">
          <h3>{t('Поиск и визуальные стили', 'Search & visual styles')}</h3>
          <div className="guide-grid guide-grid-three">
            <article className="guide-item">
              <div className="guide-item-head">
                <IconSearch size={18} />
                <strong>{t('Поиск по тегам', 'Tag search')}</strong>
              </div>
              <p>
                {t(
                  'Режим по умолчанию в верхней строке. Мгновенно ищет по именам файлов, персонажам и тегам. Несколько слов через пробел уточняют выдачу (например: ',
                  'Default mode in the top search bar. Instantly matches filenames, characters, and tags. Separate words refine results (e.g. '
                )}
                <code>blue armor</code>).
              </p>
            </article>
            <article className="guide-item">
              <div className="guide-item-head">
                <IconSparkles size={18} />
                <strong>{t('По смыслу (CLIP)', 'Semantic (CLIP)')}</strong>
              </div>
              <p>
                {t(
                  'Переключается кнопкой «По смыслу» рядом со строкой поиска или через «Меню». Понимает свободное описание сцены и атмосферы (лучше всего на английском, например: ',
                  'Toggle using the Semantic (CLIP) button next to the search bar or in Menu. Understands free-form scene & mood descriptions (e.g. '
                )}
                <code>night neon portrait</code>
                {t(
                  '). Требует локальную модель CLIP и анализ библиотеки.',
                  '). Requires downloading the local CLIP model and analyzing your library.'
                )}
              </p>
            </article>
            <article className="guide-item">
              <div className="guide-item-head">
                <IconPalette size={18} />
                <strong>{t('Визуальные стили', 'Visual styles')}</strong>
              </div>
              <p>
                {t(
                  'При анализе модель CLIP сама предлагает стили (anime, realistic, sketch, oil painting и др.) для фильтров. А в Discover → По рисовке можно обучить собственный набор рисовки по образцам.',
                  'During analysis, CLIP suggests visual styles (anime, realistic, sketch, oil painting, etc.) for filtering. In Discover → By Art Style you can also train your own style set from examples.'
                )}
              </p>
            </article>
          </div>
        </section>

        <section className="guide-card guide-ai-card">
          <div className="guide-card-head">
            <IconBrain size={20} />
            <h3>{t('Локальные AI-модели: что скачивается и безопасно ли это', 'Local AI models: what gets downloaded & privacy')}</h3>
          </div>
          <p>{t(
            'Для авто-тегов, стилей и поиска по смыслу ARTIFACT не вшивает тяжёлые веса в архив — при вашем нажатии программа один раз скачивает две открытые нейросети для распознавания изображений с Hugging Face:',
            'ARTIFACT keeps the release package lightweight by not bundling heavy weights. When you choose to download, it fetches two open image recognition models once from Hugging Face:'
          )}</p>
          <ul className="guide-list">
            <li>
              <strong>WD Tagger</strong> {t('(~361 МБ) — распознаёт содержимое картинок и предлагает подробные теги, персонажей и рейтинг контента.', '(~361 MB) — recognizes image contents and suggests detailed tags, characters, and content ratings.')}
            </li>
            <li>
              <strong>CLIP</strong> — {t('определяет визуальные стили и включает поиск по смыслу и по похожести.', 'detects visual styles and enables semantic text search and visual similarity.')}
            </li>
          </ul>
          <p className="guide-safe-note">
            <IconLock size={14} />
            <span>{t(
              'Файлы проверяются по контрольной сумме и сохраняются локально. После загрузки всё работает офлайн на вашем ПК — ваши картинки никуда не отправляются.',
              'Files are checksum-verified and stored locally. Once downloaded, everything runs 100% offline on your PC — your images never leave your machine.'
            )}</span>
          </p>
          <div className="guide-actions">
            {installed ? (
              <span className="guide-installed-pill">
                <IconCircleCheck size={16} /> {t('Модели CLIP + WD уже установлены локально', 'CLIP + WD models are already installed locally')}
              </span>
            ) : (
              <button type="button" className="guide-primary" onClick={() => { onClose(); onOpenAI(); }}>
                {t('Перейти к скачиванию моделей (AI)', 'Go to model download (AI)')}
              </button>
            )}
            <button type="button" onClick={() => { onClose(); onOpenAI(); }}>
              {t('Открыть вкладку AI', 'Open AI tab')}
            </button>
          </div>
        </section>
      </div>
    </dialog>
  );
}
