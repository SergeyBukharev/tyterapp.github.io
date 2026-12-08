import {
  ArrowUpRight,
  ChevronDown,
  FolderOpen,
  Keyboard,
  LifeBuoy,
  Shapes,
  WifiOff,
} from "lucide-react";
import { t, useLanguage } from "./i18n.js";
import SiteLayout from "./SiteLayout.jsx";
export function HelpPage() {
  const language = useLanguage();
  const text = (ru, en) => (language === "en" ? en : ru);
  const items = [
    [
      Keyboard,
      text("Как форматировать текст?", "How do I format text?"),
      text(
        "Выберите тип абзаца на нижней панели или используйте Ctrl + 1–7. Выделенный текст можно копировать и вставлять с форматированием.",
        "Select a paragraph type in the bottom toolbar or use Ctrl + 1–7. Selected text can be copied and pasted with its formatting.",
      ),
    ],
    [
      FolderOpen,
      text(
        "Как сохранить и открыть сценарий?",
        "How do I save and open a script?",
      ),
      text(
        "Текст сохраняется автоматически на устройстве. Меню документов позволяет создавать и открывать сценарии, а кнопка скачивания — экспортировать PDF, DOCX или FDX. В PRO доступен полный проект TYT.",
        "Text is saved automatically on your device. The document menu creates and opens scripts; the download button exports PDF, DOCX or FDX. PRO also supports complete TYT projects.",
      ),
    ],
    [
      WifiOff,
      text("Можно работать без интернета?", "Can I work offline?"),
      text(
        "Да. Сначала откройте редактор с интернетом и дождитесь загрузки. Для PRO один раз подтвердите email и ключ онлайн. После этого потеря связи не закрывает документ, и редактор можно перезагрузить без сети.",
        "Yes. First open the editor online and let it load. Verify your PRO email and key online once. After that, losing the connection does not close your document and the editor can reload offline.",
      ),
    ],
    [
      Shapes,
      text("Чем Free отличается от PRO?", "How do Free and PRO differ?"),
      text(
        "Free позволяет работать с двумя документами и десятью компонентами на сценарий; история доступна за 14 дней. PRO снимает эти ограничения и добавляет раскадровку, реквизит с отчётами и полный формат TYT.",
        "Free includes two documents, ten components per script and 14 days of history. PRO removes these limits and adds storyboards, props reports and complete TYT project format.",
      ),
    ],
    [
      LifeBuoy,
      text("Как открыть PRO?", "How do I open PRO?"),
      text(
        "Перейдите на /pro и введите email и ключ доступа. Если ключ не подошёл, проверьте оба поля или напишите автору.",
        "Open /pro and enter your email and access key. If the key is rejected, check both fields or contact the author.",
      ),
    ],
  ];
  return (
    <SiteLayout
      page="help"
      showActions={false}
      title={text("Помощь рядом", "Help is here")}
      description={text(
        "Короткие ответы, чтобы вы могли продолжить писать. Если вопрос остался — напишите в чат.",
        "Quick answers to help you keep writing. If you still have a question, join the chat.",
      )}
      feedLabel={t("Помощь Tyter")}
    >
      <div className="help-list">
        {items.map(([Icon, question, answer], index) => (
          <details className="help-answer" key={index} open={index === 0}>
            <summary>
              <Icon size={21} aria-hidden="true" />
              <h2>{question}</h2>
              <span className="help-answer__toggle" aria-hidden="true">
                <ChevronDown size={19} />
              </span>
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
      <section className="help-contact">
        <LifeBuoy size={28} aria-hidden="true" />
        <h2>{text("Давайте разберёмся", "Let’s work it out")}</h2>
        <p>
          {text(
            "Расскажите, что произошло, и укажите браузер и устройство. Мы поможем найти решение.",
            "Tell us what happened, along with your browser and device. We’ll help find a solution.",
          )}
        </p>
        <div className="help-contact__actions">
          <a
            className="site-button purple"
            href="https://t.me/ultraproduct"
            target="_blank"
            rel="noreferrer"
          >
            {text("Открыть чат", "Open chat")}
            <ArrowUpRight size={20} aria-hidden="true" />
          </a>
          <a className="site-text-link" href="mailto:mrbuha@ya.ru">
            mrbuha@ya.ru
          </a>
        </div>
      </section>
      <a className="site-text-link" href="/blog">
        {text(
          "Ещё больше о работе в Tyter — в блоге",
          "More about using Tyter in the blog",
        )}
        <ArrowUpRight size={18} aria-hidden="true" />
      </a>
    </SiteLayout>
  );
}
