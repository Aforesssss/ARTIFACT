import { IconSparkles, IconLock, IconCircleCheck } from '@tabler/icons-react';
import { useI18n } from './i18n.js';

export default function AIInsights({ selected, installed, status, automatic, onAuto, onInstall, onAnalyze, onCancel, onUnanalyzed }) {
  const { t, tr } = useI18n();
  const busy = status?.running || status?.installing;
  return (
    <div className="ai-tab">
      <span className="ai-icon"><IconSparkles size={26} /></span>
      <h2>{t('Локальный AI', 'Local AI')}</h2>
      {installed && (
        <span className="ai-status-badge">
          <IconCircleCheck size={14} /> {t('Модели CLIP + WD установлены локально', 'CLIP + WD models installed locally')}
        </span>
      )}
      <p>{t(
        'Нейросети распознают содержимое картинок прямо на вашем ПК. Все предложения можно исправить на вкладке «Информация».',
        'Local vision models analyze your images right on your PC. Any suggestion can be edited in the Info tab.'
      )}</p>
      <div className="ai-explain-card">
        <strong>{installed
          ? t('Как работают установленные модели:', 'How the installed models work:')
          : t('Что скачается и зачем (безопасно и локально):', 'What gets downloaded and why (safe & local):')}</strong>
        <ul>
          <li>
            <strong>{t('WD Tagger (~361 МБ)', 'WD Tagger (~361 MB)')}</strong> — {t(
              'модель распознавания картинок: автоматически проставляет подробные теги, детали, персонажей и рейтинг контента.',
              'image recognition model that generates detailed tags, scene attributes, characters, and content ratings.'
            )}
          </li>
          <li>
            <strong>CLIP</strong> — {t(
              'определяет визуальные стили (anime, sketch, oil painting и др.) и включает поиск по смыслу и похожим работам.',
              'detects visual styles (anime, sketch, oil painting, etc.) and powers semantic search and visual similarity.'
            )}
          </li>
        </ul>
        <p>{installed
          ? t('После анализа заработают авто-теги, фильтры по визуальным стилям и поиск «По смыслу (CLIP)».', 'Once images are analyzed, auto-tags, visual style filters, and Semantic (CLIP) search become available.')
          : t('Веса скачиваются один раз с Hugging Face с проверкой контрольной суммы. Ваши изображения никуда не отправляются — дальше всё работает офлайн.', 'Model weights download once from Hugging Face with checksum verification. Your images are never uploaded — everything runs offline.')}</p>
      </div>
      {!installed ? (
        <button className="ai-primary" disabled={busy || !window.artifact} onClick={onInstall}>
          {t('Скачать модели для распознавания', 'Download recognition models')}
        </button>
      ) : (
        <div className="ai-controls">
          <button className="ai-primary" disabled={busy} onClick={() => onAnalyze()}>
            {status?.cancelled && status?.pending
              ? t('Продолжить очередь анализа', 'Resume analysis queue')
              : t('Анализировать новые / устаревшие', 'Analyze new / outdated')}
          </button>
          <button disabled={busy || selected.demo} onClick={() => onAnalyze(selected.id, true)}>
            {t('Повторить анализ изображения', 'Re-analyze this image')}
          </button>
        </div>
      )}
      {installed && (
        <label className="ai-auto">
          <input type="checkbox" checked={automatic} onChange={(event) => onAuto(event.target.checked)} />{' '}
          {t('Анализировать новые изображения автоматически', 'Analyze new imports automatically')}
        </label>
      )}
      <p className="ai-note">{t(
        'Импорт анализирует только новые или изменённые файлы. Кнопка выше отдельно обновляет старые версии анализа. Ручные теги сохраняются.',
        'Import only analyzes new or changed files. The button above refreshes older analysis versions. Manual tags are preserved.'
      )}</p>
      <button onClick={onUnanalyzed}>{t('Показать ещё не проанализированные', 'Show unanalyzed images')}</button>
      {busy && (
        <div className="ai-progress">
          <p>
            {status.installing
              ? t(
                  `Загрузка модели распознавания · ${status.file || ''} ${Math.round(status.progress || 0)}%`,
                  `Downloading recognition model · ${status.file || ''} ${Math.round(status.progress || 0)}%`
                )
              : t(
                  `Обработано ${status.processed || 0} из ${status.total || 0}${status.remainingSeconds ? ` · ~${Math.ceil(status.remainingSeconds / 60)} мин осталось` : ''}`,
                  `Processed ${status.processed || 0} of ${status.total || 0}${status.remainingSeconds ? ` · ~${Math.ceil(status.remainingSeconds / 60)} min left` : ''}`
                )}
          </p>
          {status.running && <button onClick={onCancel}>{t('Пауза анализа', 'Pause analysis')}</button>}
        </div>
      )}
      {status?.cancelled && status?.pending > 0 && (
        <p>{t(
          `Анализ на паузе · в очереди ${status.pending}. Готовые результаты сохранены.`,
          `Analysis paused · ${status.pending} remaining. Completed results are saved.`
        )}</p>
      )}
      {status?.error && <p className="ai-error">{tr(status.error)}</p>}
      {!!status?.errors?.length && (
        <details>
          <summary>{t(`${status.errors.length} ошибок анализа`, `${status.errors.length} analysis errors`)}</summary>
          {status.errors.slice(0, 20).map((error, index) => (
            <p key={index}>{error.path}: {error.message}</p>
          ))}
        </details>
      )}
      <div className="ai-preview">
        <strong>{selected.name}</strong>
        {selected.ai ? (
          <>
            <p>
              {t('Стили (CLIP)', 'Styles (CLIP)')} · {selected.ai.styles?.join(', ') || t('Не определены', 'None detected')} · {t('Рейтинг', 'Rating')} · {selected.ai.contentRating || t('Без оценки', 'Unrated')}
            </p>
            <div className="tag-list">{selected.autoTags?.map((tag) => <span key={tag}>{tag}</span>)}</div>
            <p className="ai-note">{t(
              'Предложения сохранены локально; при необходимости исправьте их на вкладке «Информация».',
              'Suggestions are stored locally; edit them anytime in the Info tab.'
            )}</p>
          </>
        ) : (
          <p>{selected.demo
            ? t('Для анализа добавьте папку с оригиналами.', 'Import a folder of your images to run local AI analysis.')
            : t('Это изображение ещё не проанализировано.', 'This image has not been analyzed yet.')}</p>
        )}
      </div>
      <span className="local-only">
        <IconLock size={14} /> {t(
          'Анализ выполняется локально. Интернет нужен только для разовой загрузки моделей.',
          'Analysis runs locally. Internet is only needed for the one-time model download.'
        )}
      </span>
    </div>
  );
}
