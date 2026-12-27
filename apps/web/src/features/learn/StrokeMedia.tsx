import { useEffect, useRef, useState } from 'react';
import type HanziWriter from 'hanzi-writer';
import { Icon } from '../../components/Icon';
import { loadStrokeData } from './strokeData';

const WRITER_SIZE = 400;
const STROKE_SPEED = 0.78;

interface StrokeMediaProps {
  char: string;
}

type Mode = 'full' | 'steps';

/**
 * 占用原来的插图位置展示笔顺，不新增按钮：
 * - 点击汉字时由父组件挂载本组件 → 自动完整播放一遍；
 * - 点击本区域 → 从第一笔开始，一笔一笔播放；之后每点一下展示下一笔。
 *
 * 同一个字再次点击汉字会换 key 重新挂载，从而重新完整播放。
 */
export function StrokeMedia({ char }: StrokeMediaProps) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const writerRef = useRef<HanziWriter | null>(null);
  const totalRef = useRef(0);
  const modeRef = useRef<Mode>('full');
  const shownRef = useRef(0);
  const busyRef = useRef(false);
  const opRef = useRef(0);
  const runRef = useRef(0);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [countText, setCountText] = useState('');
  const [hint, setHint] = useState('点一下，看一笔');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    const runId = ++runRef.current;
    opRef.current += 1;
    busyRef.current = false;
    writerRef.current = null;
    modeRef.current = 'full';
    shownRef.current = 0;
    container.innerHTML = '';
    setPhase('loading');
    setCountText('');
    setHint('点一下，看一笔');

    // HanziWriter 生成的 svg 没有 viewBox，CSS 缩小宽度时会被裁切/偏移。
    // 补上 viewBox 后按实际区域等比缩放；setCharacter 重建 svg 时也要补。
    const fitSvg = () => {
      container.querySelectorAll('svg').forEach((svg) => {
        const viewBox = `0 0 ${WRITER_SIZE} ${WRITER_SIZE}`;
        if (svg.getAttribute('viewBox') !== viewBox) {
          svg.setAttribute('viewBox', viewBox);
          svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        }
      });
    };
    const observer = new MutationObserver(fitSvg);
    observer.observe(container, { childList: true, subtree: true });

    void (async () => {
      try {
        const data = await loadStrokeData(char);
        const { default: HanziWriterClass } = await import('hanzi-writer');
        if (cancelled || runId !== runRef.current) return;

        const writer = HanziWriterClass.create(container, char, {
          width: WRITER_SIZE,
          height: WRITER_SIZE,
          padding: 18,
          showOutline: true,
          showCharacter: false,
          strokeColor: '#26313D',
          outlineColor: '#D8CBB2',
          radicalColor: null,
          strokeWidth: 3,
          outlineWidth: 2,
          strokeAnimationSpeed: STROKE_SPEED,
          delayBetweenStrokes: 280,
          strokeFadeDuration: 100,
          charDataLoader: () => data,
        });
        writerRef.current = writer;
        fitSvg();
        totalRef.current = data.strokes.length;
        setCountText(`共 ${data.strokes.length} 笔`);
        setPhase('ready');

        const op = ++opRef.current;
        busyRef.current = true;
        try {
          await writer.animateCharacter();
        } finally {
          if (op === opRef.current && runId === runRef.current) busyRef.current = false;
        }
      } catch {
        if (!cancelled && runId === runRef.current) {
          setPhase('error');
          setCountText('');
        }
      }
    })();

    return () => {
      cancelled = true;
      observer.disconnect();
      runRef.current += 1;
      opRef.current += 1;
      writerRef.current = null;
      container.innerHTML = '';
    };
  }, [char]);

  const showFirstStroke = (writer: HanziWriter, runId: number) => {
    const op = ++opRef.current;
    busyRef.current = true;
    void (async () => {
      try {
        await writer.setCharacter(char);
        if (op !== opRef.current || runId !== runRef.current) return;
        shownRef.current = 0;
        await writer.animateStroke(0);
        if (op !== opRef.current || runId !== runRef.current) return;
        shownRef.current = 1;
        const total = totalRef.current;
        setCountText(total > 1 ? `第 1 笔 / 共 ${total} 笔` : `共 ${total} 笔`);
        setHint(total > 1 ? '点一下，看下一笔' : '点一下，重新看');
      } catch {
        if (runId === runRef.current) setPhase('error');
      } finally {
        if (op === opRef.current && runId === runRef.current) busyRef.current = false;
      }
    })();
  };

  const showNextStroke = (writer: HanziWriter, runId: number) => {
    const index = shownRef.current;
    const op = ++opRef.current;
    busyRef.current = true;
    void (async () => {
      try {
        await writer.animateStroke(index);
        if (op !== opRef.current || runId !== runRef.current) return;
        shownRef.current = index + 1;
        const total = totalRef.current;
        if (shownRef.current >= total) {
          setCountText(`共 ${total} 笔`);
          setHint('点一下，重新看');
        } else {
          setCountText(`第 ${shownRef.current} 笔 / 共 ${total} 笔`);
        }
      } catch {
        if (runId === runRef.current) setPhase('error');
      } finally {
        if (op === opRef.current && runId === runRef.current) busyRef.current = false;
      }
    })();
  };

  const handleAreaClick = () => {
    const writer = writerRef.current;
    if (!writer || phase !== 'ready' || totalRef.current === 0) return;
    const runId = runRef.current;

    if (modeRef.current === 'full') {
      // 自动播放途中或播完后点击：回到第一笔，改为手动一笔一笔看。
      modeRef.current = 'steps';
      showFirstStroke(writer, runId);
      return;
    }

    if (busyRef.current) return;
    if (shownRef.current >= totalRef.current) {
      showFirstStroke(writer, runId);
      return;
    }
    showNextStroke(writer, runId);
  };

  return (
    <button
      type="button"
      className="card-image card-image--study card-image--button stroke-media"
      onClick={handleAreaClick}
      disabled={phase !== 'ready'}
      aria-label={`看「${char}」的笔顺。${countText}。${hint}`}
    >
      <span ref={containerRef} className="stroke-media__stage" aria-hidden="true" />
      {phase === 'loading' ? (
        <span className="stroke-media__message" role="status">
          笔顺正在拿来…
        </span>
      ) : null}
      {phase === 'error' ? (
        <span className="stroke-media__message" role="alert">
          这个字的笔顺暂时看不了
        </span>
      ) : null}
      {phase === 'ready' ? (
        <>
          <span className="stroke-media__count" aria-hidden="true">
            {countText}
          </span>
          <span className="card-image__hint" aria-hidden="true">
            <Icon name="play" size={22} />
            <span>{hint}</span>
          </span>
        </>
      ) : null}
    </button>
  );
}
