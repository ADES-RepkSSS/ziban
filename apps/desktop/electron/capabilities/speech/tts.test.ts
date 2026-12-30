import { describe, expect, it } from 'vitest';
import {
  qwenSpeechEndpoint,
  resolveQwenAudioUrl,
  speechEndpoint,
  validateSpeechEndpoint,
} from './tts';

describe('cloud TTS endpoint', () => {
  it('补全 /v1/audio/speech，不重复拼接', () => {
    expect(speechEndpoint('https://api.openai.com/v1')).toBe(
      'https://api.openai.com/v1/audio/speech',
    );
    expect(speechEndpoint('https://api.openai.com/v1/audio/speech')).toBe(
      'https://api.openai.com/v1/audio/speech',
    );
    expect(speechEndpoint('http://127.0.0.1:8000/v1/')).toBe(
      'http://127.0.0.1:8000/v1/audio/speech',
    );
    expect(qwenSpeechEndpoint('https://dashscope.aliyuncs.com/api/v1')).toBe(
      'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
    );
    expect(
      qwenSpeechEndpoint(
        'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
      ),
    ).toBe('https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation');
  });

  it('拒绝 file:// 和普通 http 公网地址，允许 IPv4/IPv6 本机地址', () => {
    expect(validateSpeechEndpoint('file:///etc/passwd')).not.toBeNull();
    expect(validateSpeechEndpoint('http://api.example.com/v1')).not.toBeNull();
    expect(validateSpeechEndpoint('https://user:pass@api.example.com/v1')).not.toBeNull();
    expect(validateSpeechEndpoint('https://api.example.com/v1?x=1')).not.toBeNull();
    expect(validateSpeechEndpoint('http://127.0.0.1:8000/v1')).toBeNull();
    expect(validateSpeechEndpoint('http://[::1]:8000/v1')).toBeNull();
  });

  it('校验千问音频下载链接，阻止非法协议与跨源回环', () => {
    expect(
      resolveQwenAudioUrl(
        'http://dashscope-result.oss-cn-beijing.aliyuncs.com/a.wav?sig=1',
        'https://dashscope.aliyuncs.com/api/v1',
      ),
    ).toBe('https://dashscope-result.oss-cn-beijing.aliyuncs.com/a.wav?sig=1');
    expect(
      resolveQwenAudioUrl('file:///etc/passwd', 'https://dashscope.aliyuncs.com/api/v1'),
    ).toBeNull();
    expect(
      resolveQwenAudioUrl('http://127.0.0.1:8080/a.wav', 'https://dashscope.aliyuncs.com/api/v1'),
    ).toBeNull();
    expect(
      resolveQwenAudioUrl('http://169.254.169.254/latest', 'https://dashscope.aliyuncs.com/api/v1'),
    ).toBeNull();
    expect(
      resolveQwenAudioUrl('http://127.0.0.1:8080/a.wav', 'http://127.0.0.1:8080/api/v1'),
    ).toBe('http://127.0.0.1:8080/a.wav');
  });

  it('空网址给出可读提示', () => {
    expect(validateSpeechEndpoint('')).toContain('网址');
  });
});
