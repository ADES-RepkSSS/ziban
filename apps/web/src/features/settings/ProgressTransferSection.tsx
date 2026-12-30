import { useRef, useState } from 'react';
import {
  decodeProgressBackup,
  encodeProgressBackup,
  type ProgressBackupSummary,
  type ProgressState,
} from '@ziban/core';
import { useProgress } from '../../app/ProgressProvider';
import { BigButton } from '../../components/BigButton';
import { Icon } from '../../components/Icon';

interface PendingRestore {
  progress: ProgressState;
  summary: ProgressBackupSummary;
}

/**
 * 学习记录备份/转移。
 *
 * 不读写文件、不联网、不依赖 Electron API：文本可以贴到微信/备忘录/邮件里，
 * 在另一个浏览器里再贴回来。复制失败时退回到“选中 + Ctrl+C”，不假装成功。
 */
export function ProgressTransferSection() {
  const { progress, restore } = useProgress();
  const [exported, setExported] = useState<string | null>(null);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [checkError, setCheckError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingRestore | null>(null);
  const [restoreNotice, setRestoreNotice] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const codeRef = useRef<HTMLTextAreaElement>(null);

  const currentCards = Object.keys(progress.cards).length;

  const generate = () => {
    setCopyNotice(null);
    setRestoreNotice(null);
    setRestoreError(null);
    setPending(null);
    setCheckError(null);
    try {
      const code = encodeProgressBackup(progress);
      setExported(code);
      setCopyNotice('进度文本生成好了。点“复制进度文本”，再粘贴到微信、备忘录或邮件里。');
    } catch {
      setExported(null);
      setCopyNotice('这次没生成出来；刷新页面后再试一次。');
    }
  };

  const copyExported = async () => {
    if (!exported) return;
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(exported);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      const el = codeRef.current;
      if (el) {
        el.focus();
        el.select();
        try {
          copied = document.execCommand('copy');
        } catch {
          copied = false;
        }
      }
    }
    setCopyNotice(
      copied
        ? '复制好了。去另一台设备，把整段粘贴进来，再点“检查这段进度”。'
        : '浏览器没让自动复制。文本已经选中，请按 Ctrl+C（或长按复制）。',
    );
  };

  const validate = (value = input) => {
    setRestoreNotice(null);
    setRestoreError(null);
    const decoded = decodeProgressBackup(value);
    if (!decoded.ok) {
      setPending(null);
      setCheckError(decoded.message);
      return;
    }
    setCheckError(null);
    setPending({
      progress: decoded.progress,
      summary: decoded.summary,
    });
  };

  const confirmRestore = () => {
    if (!pending) return;
    setRestoreNotice(null);
    setRestoreError(null);
    const ok = restore(pending.progress);
    setPending(null);
    setInput('');
    setExported(null);
    setCopyNotice(null);
    if (ok) {
      setRestoreNotice(
        `恢复好了：${pending.summary.cards} 个字、${pending.summary.sessionsFinished} 次完成。可以回首页看看。`,
      );
    } else {
      setRestoreError(
        '进度已经恢复到当前页面，但浏览器不让保存到本机。请先允许本站保存数据；否则关掉页面会丢。',
      );
    }
  };

  return (
    <section className="settings-group" aria-labelledby="transfer-title">
      <div className="settings-group__head">
        <h2 id="transfer-title">把学习记录带走</h2>
        <p>
          换电脑、换浏览器，或者家里人想接着认字时，用这段进度文本搬过去。
          它是纯文本，不是文件，可以粘贴到微信、备忘录或邮件里。
        </p>
      </div>

      <div className="settings-note">
        进度文本只包含认过的字、复习时间、学习设置和次数；<strong>不包含 API Key、密码或聊天内容</strong>。
        不要把它发到公开群聊，只发给家里人。
      </div>

      <div className="progress-transfer__block">
        <h3 className="settings-subtitle">先带走现在的进度</h3>
        <p className="progress-transfer__hint">
          这台设备现在有 {currentCards} 个字、{progress.stats.sessionsFinished} 次完成。
        </p>
        <button type="button" className="text-tool" onClick={generate}>
          <Icon name="textLines" size={22} />
          生成进度文本
        </button>

        {exported ? (
          <>
            <textarea
              ref={codeRef}
              className="progress-transfer__code"
              aria-label="进度文本"
              value={exported}
              readOnly
              rows={5}
              spellCheck={false}
              onFocus={(event) => event.currentTarget.select()}
            />
            <div className="progress-transfer__actions">
              <button type="button" className="text-tool" onClick={() => void copyExported()}>
                <Icon name="paste" size={22} />
                复制进度文本
              </button>
              <span className="progress-transfer__size">{exported.length} 个字符</span>
            </div>
          </>
        ) : null}

        {copyNotice ? (
          <p className="helper-notice" role="status">
            <Icon name="info" size={20} />
            {copyNotice}
          </p>
        ) : null}
      </div>

      <div className="progress-transfer__block">
        <h3 className="settings-subtitle">把另一台设备的进度带回来</h3>
        <p className="progress-transfer__hint">
          把整段进度文本粘贴进来（包括开头和结尾），先检查，再确认恢复。恢复会覆盖这台设备现在的记录。
        </p>
        <textarea
          className="progress-transfer__code"
          aria-label="粘贴进度文本"
          value={input}
          onChange={(event) => {
            setInput(event.target.value);
            setPending(null);
            setCheckError(null);
            setRestoreNotice(null);
            setRestoreError(null);
          }}
          placeholder="在这里粘贴整段进度文本（Ctrl+V）…"
          rows={4}
          spellCheck={false}
        />
        <div className="progress-transfer__actions">
          <button
            type="button"
            className="text-tool"
            onClick={() => validate()}
            disabled={!input.trim()}
          >
            <Icon name="check" size={22} />
            检查这段进度
          </button>
        </div>

        {checkError ? (
          <p className="settings-note settings-note--warn" role="alert">
            {checkError}
          </p>
        ) : null}

        {pending ? (
          <div className="progress-transfer__preview" role="status">
            <strong>检查通过，准备恢复</strong>
            <p>
              这段进度里有 <strong>{pending.summary.cards}</strong> 个字、完成{' '}
              {pending.summary.sessionsFinished} 次、累计认过 {pending.summary.cardsFinished} 次。
              这台设备现在有 {currentCards} 个字；确认后会替换成这段进度。
            </p>
            <div className="progress-transfer__actions">
              <BigButton variant="secondary" onClick={() => setPending(null)}>
                先不恢复
              </BigButton>
              <BigButton variant="primary" icon="check" onClick={confirmRestore}>
                确认恢复
              </BigButton>
            </div>
          </div>
        ) : null}

        {restoreNotice ? (
          <p className="helper-notice" role="status">
            <Icon name="info" size={20} />
            {restoreNotice}
          </p>
        ) : null}
        {restoreError ? (
          <p className="settings-note settings-note--warn" role="alert">
            {restoreError}
          </p>
        ) : null}
      </div>
    </section>
  );
}
